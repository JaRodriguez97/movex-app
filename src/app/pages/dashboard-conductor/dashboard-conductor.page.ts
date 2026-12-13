import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { LocationService } from '../../core/services/location.service';
import { Service, ServicesService } from '../../core/services/services.service';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { ConductorNavComponent } from '../../shared/components/conductor-nav/conductor-nav.component';

@Component({
  selector: 'app-dashboard-conductor',
  templateUrl: './dashboard-conductor.page.html',
  styleUrls: ['./dashboard-conductor.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    CommonModule,
    ConductorNavComponent,
    AppHeaderComponent,
  ],
})
export class DashboardConductorPage
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('mapaContainer') mapaContainer!: ElementRef<HTMLDivElement>;

  private servicesService = inject(ServicesService);
  private router = inject(Router);
  private geoService = inject(GeolocationService);
  private authService = inject(AuthService);
  private locationService = inject(LocationService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  availableService: Service | null = null;
  isAccepting: boolean = false;
  isOnline: boolean = false;
  driverTrips: number = 0;
  driverRating: number = 5.0;
  todayEarnings: number = 0;

  private map: MapLibreMap | null = null;
  private mapReady = false;
  private resizeObserver: ResizeObserver | null = null;
  private pollingInterval: any = null;
  private geoSub: Subscription | null = null;

  private driverMarker: Marker | null = null;
  private pickupMarker: Marker | null = null;
  private destMarker: Marker | null = null;

  private routeSourceId = 'driver-route-source';
  private routeLayerId = 'driver-route-layer';
  private routePlotted = false;

  ngOnInit() {
    // 1. If driver already has an active service, redirect to active trip view
    this.servicesService.getActiveService().subscribe((active) => {
      if (active) this.router.navigate(['/servicio-en-curso']);
    });

    // 2. Fetch driver status and stats
    this.authService.getDriverStatus().subscribe({
      next: (status) => {
        this.isOnline = status.driverStatus === 'AVAILABLE';
        this.loadDriverStats();
        if (this.isOnline) {
          this.startPollingAndTracking();
        }
      },
      error: (err) => {
        console.error('Error fetching driver status:', err);
        this.loadDriverStats();
      },
    });

    // 3. Subscribe to real-time location changes
    this.geoSub = this.geoService.state$.subscribe((state) => {
      if (state.status === 'success' && state.latitude && state.longitude) {
        this.centerMapOnPosition(state.latitude, state.longitude);
        if (this.isOnline) {
          this.locationService
            .updateDriverLocationV2(state.latitude, state.longitude)
            .subscribe({
              error: (e) => console.error('Error updating driver location:', e),
            });
        }
      }
    });
    this.geoService.init();
  }

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnDestroy() {
    this.stopPollingAndTracking();
    this.geoSub?.unsubscribe();
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
    this.clearMarkers();
  }

  private initMap() {
    if (!this.mapaContainer?.nativeElement) return;

    this.map = new MapLibreMap({
      container: this.mapaContainer.nativeElement,
      style: 'https://tiles.openfreemap.org/styles/dark',
      center: [-77.1315, 1.6045], // La Unión, Nariño, Colombia
      zoom: 13,
      maxZoom: 20,
      attributionControl: false,
    });

    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) {
        this.map.resize();
      }
    });
    this.resizeObserver.observe(this.mapaContainer.nativeElement);

    this.map.on('load', () => {
      this.mapReady = true;
      this.map?.resize();
      const s = this.geoService.currentState;
      if (s.status === 'success' && s.latitude && s.longitude) {
        this.centerMapOnPosition(s.latitude, s.longitude);
      }
    });
  }

  private centerMapOnPosition(lat: number, lng: number) {
    if (!this.map || !this.mapReady || this.routePlotted) return;

    this.map.setCenter([lng, lat]);
    this.map.setZoom(15);

    if (this.driverMarker) {
      this.driverMarker.setLngLat([lng, lat]);
    } else {
      const el = document.createElement('div');
      el.className = 'driver-location-marker';
      el.innerHTML = `
        <div style="
          width: 20px; height: 20px; border-radius: 50%;
          background: #C5F6ED; border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(197,246,237,0.4), 0 4px 12px rgba(0,0,0,0.4);
        "></div>
      `;
      this.driverMarker = new Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(this.map);
    }
  }

  toggleOnlineStatus() {
    const newStatus = this.isOnline ? 'OFFLINE' : 'AVAILABLE';
    this.authService.updateDriverStatus(newStatus).subscribe({
      next: () => {
        this.isOnline = !this.isOnline;
        if (this.isOnline) {
          this.startPollingAndTracking();
        } else {
          this.stopPollingAndTracking();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error updating driver status:', err);
        alert('Error al actualizar el estado de servicio.');
      },
    });
  }

  private startPollingAndTracking() {
    if (this.pollingInterval) clearInterval(this.pollingInterval);

    this.fetchAvailable();
    this.pollingInterval = setInterval(() => this.fetchAvailable(), 5000);

    const s = this.geoService.currentState;
    if (s.latitude && s.longitude) {
      this.locationService
        .updateDriverLocationV2(s.latitude, s.longitude)
        .subscribe();
    }
  }

  private stopPollingAndTracking() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.availableService = null;
    this.clearRouteFromMap();
    this.cdr.detectChanges();
  }

  loadDriverStats() {
    this.authService.getDriverStats().subscribe({
      next: (stats) => {
        this.driverTrips = stats.completedTrips;
        this.driverRating = stats.averageRating;
        this.todayEarnings = stats.todayEarnings ?? 0;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading stats:', err);
      },
    });
  }

  fetchAvailable() {
    if (!this.isOnline) return;

    this.servicesService.getAvailableServices().subscribe({
      next: (services) => {
        if (services && services.length > 0) {
          const service = services[0];
          const isNewService =
            !this.availableService || this.availableService.id !== service.id;
          this.availableService = service;
          if (isNewService) {
            this.drawRouteOnMap(service);
          }
        } else {
          this.availableService = null;
          this.clearRouteFromMap();
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error fetching available services:', err),
    });
  }

  private drawRouteOnMap(service: Service) {
    if (!this.map || !this.mapReady) return;

    this.clearMarkers();

    const driverLat = this.geoService.currentState.latitude || 1.6045;
    const driverLng = this.geoService.currentState.longitude || -77.1315;
    const pickupLat = Number(service.pickupLat);
    const pickupLng = Number(service.pickupLng);
    const destLat = Number(service.destinationLat);
    const destLng = Number(service.destinationLng);

    // Create Pickup Marker (Blue / Cliente)
    const elPickup = document.createElement('div');
    elPickup.className = 'pickup-marker';
    elPickup.innerHTML = `
      <div style="
        width: 16px; height: 16px; border-radius: 50%;
        background: #007aff; border: 2px solid white;
        box-shadow: 0 4px 8px rgba(0,0,0,0.4);
      "></div>
    `;
    this.pickupMarker = new Marker({ element: elPickup })
      .setLngLat([pickupLng, pickupLat])
      .addTo(this.map);

    // Create Destination Marker (Red / Destino)
    const elDest = document.createElement('div');
    elDest.className = 'dest-marker';
    elDest.innerHTML = `
      <div style="
        width: 16px; height: 16px; border-radius: 50%;
        background: #ff3b30; border: 2px solid white;
        box-shadow: 0 4px 8px rgba(0,0,0,0.4);
      "></div>
    `;
    this.destMarker = new Marker({ element: elDest })
      .setLngLat([destLng, destLat])
      .addTo(this.map);

    // Create Driver Marker (Cyan / Conductor)
    const elDriver = document.createElement('div');
    elDriver.className = 'driver-marker';
    elDriver.innerHTML = `
      <div style="
        width: 20px; height: 20px; border-radius: 50%;
        background: #C5F6ED; border: 3px solid white;
        box-shadow: 0 0 0 4px rgba(197,246,237,0.4), 0 4px 12px rgba(0,0,0,0.4);
      "></div>
    `;
    this.driverMarker = new Marker({ element: elDriver })
      .setLngLat([driverLng, driverLat])
      .addTo(this.map);

    // Trace combined route (Driver -> Pickup -> Destination)
    const url = `https://router.project-osrm.org/route/v1/driving/${driverLng},${driverLat};${pickupLng},${pickupLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (res && res.routes && res.routes.length > 0) {
          const routeGeometry = res.routes[0].geometry;

          if (this.map?.getSource(this.routeSourceId)) {
            const source: any = this.map.getSource(this.routeSourceId);
            source.setData({
              type: 'Feature',
              properties: {},
              geometry: routeGeometry,
            });
          } else {
            this.map?.addSource(this.routeSourceId, {
              type: 'geojson',
              data: {
                type: 'Feature',
                properties: {},
                geometry: routeGeometry,
              },
            });

            this.map?.addLayer({
              id: this.routeLayerId,
              type: 'line',
              source: this.routeSourceId,
              layout: {
                'line-join': 'round',
                'line-cap': 'round',
              },
              paint: {
                'line-color': '#C5F6ED',
                'line-width': 6,
              },
            });
          }

          this.routePlotted = true;
          this.fitMapToMultipleCoords([
            [driverLng, driverLat],
            [pickupLng, pickupLat],
            [destLng, destLat],
          ]);
        }
      },
      error: (err) => console.error('Error drawing combined route:', err),
    });
  }

  private fitMapToMultipleCoords(coords: number[][]) {
    if (!this.map || !this.mapReady) return;
    const lngs = coords.map((c) => c[0]);
    const lats = coords.map((c) => c[1]);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);

    this.map.fitBounds(
      [
        [minLng - 0.005, minLat - 0.005],
        [maxLng + 0.005, maxLat + 0.005],
      ],
      { padding: 80 }
    );
  }

  private clearRouteFromMap() {
    if (this.map && this.mapReady) {
      if (this.map.getLayer(this.routeLayerId)) {
        this.map.removeLayer(this.routeLayerId);
      }
      if (this.map.getSource(this.routeSourceId)) {
        this.map.removeSource(this.routeSourceId);
      }
    }
    this.routePlotted = false;
    this.clearMarkers();

    const s = this.geoService.currentState;
    if (s.status === 'success' && s.latitude && s.longitude) {
      this.centerMapOnPosition(s.latitude, s.longitude);
    }
  }

  private clearMarkers() {
    if (this.pickupMarker) {
      this.pickupMarker.remove();
      this.pickupMarker = null;
    }
    if (this.destMarker) {
      this.destMarker.remove();
      this.destMarker = null;
    }
    if (this.driverMarker) {
      this.driverMarker.remove();
      this.driverMarker = null;
    }
  }

  onAcceptService(id: string) {
    if (this.isAccepting) return;
    this.isAccepting = true;

    this.servicesService.acceptService(id).subscribe({
      next: () => {
        this.isAccepting = false;
        this.router.navigate(['/servicio-en-curso']);
      },
      error: (err) => {
        this.isAccepting = false;
        alert(
          err?.error?.message ||
            'Error al aceptar el servicio. Es posible que ya haya sido tomado.'
        );
        this.fetchAvailable();
      },
    });
  }
}

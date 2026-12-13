import { Component, OnInit, OnDestroy, inject, ElementRef, ViewChild, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { IonContent } from '@ionic/angular/standalone';
import { ServicesService, Service } from '../../core/services/services.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { LocationService } from '../../core/services/location.service';
import { Subscription } from 'rxjs';
import { Map as MapLibreMap, Marker } from 'maplibre-gl';

@Component({
  selector: 'app-servicio-en-curso',
  templateUrl: './servicio-en-curso.page.html',
  styleUrls: ['./servicio-en-curso.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule]
})
export class ServicioEnCursoPage implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('mapaContainer') mapaContainer!: ElementRef<HTMLDivElement>;

  private servicesService = inject(ServicesService);
  private router = inject(Router);
  private http = inject(HttpClient);
  private geoService = inject(GeolocationService);
  private locationService = inject(LocationService);
  private cdr = inject(ChangeDetectorRef);

  activeService: Service | null = null;
  isLoading: boolean = true;
  isSubmitting: boolean = false;
  routeDistance: string = '';
  routeDuration: string = '';

  private map: MapLibreMap | null = null;
  private mapReady = false;
  private resizeObserver: ResizeObserver | null = null;
  private userMarker: Marker | null = null;
  private pickupMarker: Marker | null = null;
  private destMarker: Marker | null = null;

  private geoSub: Subscription | null = null;
  private routePlotted = false;
  private previousStatus: string | null = null;

  private routeSourceId = 'route';
  private routeLayerId = 'route-layer';
  private hasCenteredOnDriver = false;

  private lastUploadedLat: number | null = null;
  private lastUploadedLng: number | null = null;

  ngOnInit() {
    this.fetchActiveService();
    this.geoService.init();

    // Subscribe to driver location changes to update marker, redraw route, and update DB on movement
    this.geoSub = this.geoService.state$.subscribe((state) => {
      if (state.status === 'success' && state.latitude && state.longitude) {
        const vType = this.activeService?.driver?.driverProfile?.vehicles?.[0]?.vehicleType;
        this.updateDriverMarker(state.latitude, state.longitude, vType);
        this.drawRoute();

        // Check if driver has moved by a small threshold (approx 2 meters) to avoid DB spamming
        const moveThreshold = 0.00002;
        const hasMoved = this.lastUploadedLat === null || this.lastUploadedLng === null ||
          Math.abs(state.latitude - this.lastUploadedLat) > moveThreshold ||
          Math.abs(state.longitude - this.lastUploadedLng) > moveThreshold;

        if (hasMoved) {
          this.lastUploadedLat = state.latitude;
          this.lastUploadedLng = state.longitude;
          this.locationService.updateDriverPosition(state.latitude, state.longitude).subscribe({
            error: (err) => console.error('Error updating driver position in DB:', err)
          });
        }

        if (!this.hasCenteredOnDriver && this.mapReady && this.map) {
          this.hasCenteredOnDriver = true;
          this.map.setCenter([state.longitude, state.latitude]);
          this.map.setZoom(15);
        }
      }
    });
  }

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnDestroy() {
    this.geoSub?.unsubscribe();
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  fetchActiveService() {
    this.isLoading = true;
    this.servicesService.getActiveService().subscribe({
      next: (service) => {
        this.isLoading = false;
        if (service) {
          if (this.previousStatus && this.previousStatus !== service.status) {
            this.routePlotted = false;
          }
          this.previousStatus = service.status;
          this.activeService = service;
          this.updateStaticMarkers();
          this.drawRoute();
        } else {
          this.router.navigate(['/dashboard-conductor']);
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error fetching active service:', err);
        this.router.navigate(['/dashboard-conductor']);
      }
    });
  }

  private initMap() {
    if (!this.mapaContainer?.nativeElement) return;

    this.map = new MapLibreMap({
      container: this.mapaContainer.nativeElement,
      style: 'https://tiles.openfreemap.org/styles/dark',
      center: [-77.1315, 1.6045], // Default La Unión, Nariño
      zoom: 14,
      maxZoom: 20,
      attributionControl: false,
    });

    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) this.map.resize();
    });
    this.resizeObserver.observe(this.mapaContainer.nativeElement);

    this.map.on('load', () => {
      this.mapReady = true;
      this.map?.resize();
      
      const s = this.geoService.currentState;
      if (s.status === 'success' && s.latitude && s.longitude) {
        const vType = this.activeService?.driver?.driverProfile?.vehicles?.[0]?.vehicleType;
        this.updateDriverMarker(s.latitude, s.longitude, vType);
        if (!this.hasCenteredOnDriver) {
          this.hasCenteredOnDriver = true;
          this.map?.setCenter([s.longitude, s.latitude]);
          this.map?.setZoom(15);
        }
      }

      this.updateStaticMarkers();
      this.drawRoute();
    });
  }

  private getVehicleIcon(vehicleType?: string): string {
    switch (vehicleType) {
      case 'BICYCLE':
        return 'pedal_bike';
      case 'MOTORCYCLE':
        return 'two_wheeler';
      case 'TRUCK':
        return 'local_shipping';
      case 'CAR':
        return 'directions_car';
      case 'TAXI':
        return 'local_taxi';
      default:
        return 'local_taxi';
    }
  }

  private updateDriverMarker(lat: number, lng: number, vehicleType?: string) {
    if (!this.map || !this.mapReady) return;

    const icon = this.getVehicleIcon(vehicleType);

    if (this.userMarker) {
      this.userMarker.setLngLat([lng, lat]);
      const iconSpan = this.userMarker.getElement().querySelector('.material-symbols-outlined');
      if (iconSpan) {
        iconSpan.textContent = icon;
      }
    } else {
      const el = document.createElement('div');
      el.className = 'driver-marker';
      el.innerHTML = `
        <div style="
          display: flex; align-items: center; justify-content: center;
          width: 38px; height: 38px; border-radius: 50%; z-index:10;
          background: #C5F6ED; border: 2px solid #121415;
          box-shadow: 0 4px 12px rgba(0,0,0,0.4);
        ">
          <span class="material-symbols-outlined" style="
            color: #121415; font-size: 20px; font-variation-settings: 'FILL' 1;
            display: block; line-height: 1;
          ">${icon}</span>
        </div>
      `;
      this.userMarker = new Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(this.map);
    }
  }

  private updateStaticMarkers() {
    if (!this.map || !this.mapReady || !this.activeService) return;

    // Pickup Marker
    if (this.activeService.pickupLat && this.activeService.pickupLng) {
      if (!this.pickupMarker) {
        const el = document.createElement('div');
        el.className = 'pickup-marker';
        el.innerHTML = `
          <div style="
            display: flex; align-items: center; justify-content: center;
            width: 34px; height: 34px; border-radius: 50%; z-index:9;
            background: #ffffff; border: 2px solid #121415;
            box-shadow: 0 4px 12px rgba(0,0,0,0.4);
          ">
            <span class="material-symbols-outlined" style="
              color: #121415; font-size: 18px; font-variation-settings: 'FILL' 1;
              display: block; line-height: 1;
            ">person</span>
          </div>
        `;
        this.pickupMarker = new Marker({ element: el })
          .setLngLat([Number(this.activeService.pickupLng), Number(this.activeService.pickupLat)])
          .addTo(this.map);
      }
    }

    // Destination Marker
    if (this.activeService.status === 'IN_PROGRESS') {
      if (!this.destMarker && this.activeService.destinationLat && this.activeService.destinationLng) {
        const el = document.createElement('div');
        el.className = 'dest-marker';
        el.innerHTML = `
          <div style="
            display: flex; align-items: center; justify-content: center;
            width: 34px; height: 34px; border-radius: 50%;
            background: #ff3b30; border: 2px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.4);
          ">
            <span class="material-symbols-outlined" style="
              color: #ffffff; font-size: 18px; font-variation-settings: 'FILL' 1;
              display: block; line-height: 1;
            ">location_on</span>
          </div>
        `;
        this.destMarker = new Marker({ element: el })
          .setLngLat([Number(this.activeService.destinationLng), Number(this.activeService.destinationLat)])
          .addTo(this.map);
      }
    } else {
      if (this.destMarker) {
        this.destMarker.remove();
        this.destMarker = null;
      }
    }
  }

  drawRoute() {
    if (!this.map || !this.mapReady || !this.activeService) return;

    let startLat: number | null = null;
    let startLng: number | null = null;
    let endLat: number | null = null;
    let endLng: number | null = null;

    const currentDriverLat = this.geoService.currentState.latitude;
    const currentDriverLng = this.geoService.currentState.longitude;

    if (currentDriverLat === null || currentDriverLng === null || currentDriverLat === 0) {
      console.warn('Driver coordinates are not loaded yet');
      return;
    }

    if (this.activeService.status === 'ACCEPTED') {
      startLat = Number(currentDriverLat);
      startLng = Number(currentDriverLng);
      endLat = Number(this.activeService.pickupLat);
      endLng = Number(this.activeService.pickupLng);
    } else if (this.activeService.status === 'IN_PROGRESS') {
      startLat = Number(this.activeService.pickupLat);
      startLng = Number(this.activeService.pickupLng);
      endLat = Number(this.activeService.destinationLat);
      endLng = Number(this.activeService.destinationLng);
    }

    if (startLat === null || startLng === null || endLat === null || endLng === null) {
      return;
    }

    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (res && res.routes && res.routes.length > 0) {
          const routeGeometry = res.routes[0].geometry;

          if (this.map?.getSource(this.routeSourceId)) {
            const source: any = this.map.getSource(this.routeSourceId);
            source.setData({
              type: 'Feature',
              properties: {},
              geometry: routeGeometry
            });
          } else {
            this.map?.addSource(this.routeSourceId, {
              type: 'geojson',
              data: {
                type: 'Feature',
                properties: {},
                geometry: routeGeometry
              }
            });

            this.map?.addLayer({
              id: this.routeLayerId,
              type: 'line',
              source: this.routeSourceId,
              layout: {
                'line-join': 'round',
                'line-cap': 'round'
              },
              paint: {
                'line-color': '#C5F6ED',
                'line-width': 6
              }
            });
          }

          const route = res.routes[0];
          const distKm = (route.distance / 1000).toFixed(1);
          const durMin = Math.round(route.duration / 60);
          this.routeDistance = `${distKm} km`;
          this.routeDuration = `${durMin} min`;
          this.cdr.detectChanges();

          if (!this.routePlotted) {
            this.routePlotted = true;
            this.fitMapToBounds(startLat!, startLng!, endLat!, endLng!);
          }
        }
      },
      error: (err) => console.error('Error drawing route:', err)
    });
  }

  private fitMapToBounds(lat1: number, lng1: number, lat2: number, lng2: number) {
    if (!this.map || !this.mapReady) return;
    const minLng = Math.min(lng1, lng2);
    const maxLng = Math.max(lng1, lng2);
    const minLat = Math.min(lat1, lat2);
    const maxLat = Math.max(lat1, lat2);

    this.map.fitBounds([
      [minLng - 0.005, minLat - 0.005],
      [maxLng + 0.005, maxLat + 0.005]
    ], { padding: 80 });
  }

  onActionClick() {
    if (!this.activeService || this.isSubmitting) return;

    if (this.activeService.status === 'IN_PROGRESS') {
      // Navigate to final confirmation screen with serviceId
      this.router.navigate(['/finalizacion-viaje'], {
        queryParams: { serviceId: this.activeService.id }
      });
      return;
    }

    this.isSubmitting = true;
    this.servicesService.updateStatus(this.activeService.id, 'IN_PROGRESS').subscribe({
      next: () => {
        this.isSubmitting = false;
        this.fetchActiveService();
      },
      error: (err) => {
        this.isSubmitting = false;
        alert(err?.error?.message || 'Error al iniciar el servicio');
      }
    });
  }

  centerMapOnDriver() {
    const state = this.geoService.currentState;
    if (state.status === 'success' && state.latitude && state.longitude && this.map && this.mapReady) {
      this.map.setCenter([state.longitude, state.latitude]);
      this.map.setZoom(15);
    } else {
      this.geoService.getCurrentPosition().then(s => {
        if (s.status === 'success' && s.latitude && s.longitude && this.map && this.mapReady) {
          this.map.setCenter([s.longitude, s.latitude]);
          this.map.setZoom(15);
        }
      });
    }
  }
}

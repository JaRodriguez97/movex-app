import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ElementRef,
  ViewChild,
  AfterViewInit,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { IonContent } from '@ionic/angular/standalone';
import { ServicesService, Service } from '../../core/services/services.service';
import { Map as MapLibreMap, Marker } from 'maplibre-gl';

@Component({
  selector: 'app-viaje-en-curso-cliente',
  templateUrl: './viaje-en-curso-cliente.page.html',
  styleUrls: ['./viaje-en-curso-cliente.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule],
})
export class ViajeEnCursoClientePage
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('mapaContainer') mapaContainer!: ElementRef<HTMLDivElement>;

  private servicesService = inject(ServicesService);
  private router = inject(Router);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  activeService: Service | null = null;
  private pollingInterval: any = null;
  isLoading: boolean = true;
  routeDistance: string = '';
  routeDuration: string = '';

  private map: MapLibreMap | null = null;
  private mapReady = false;
  private resizeObserver: ResizeObserver | null = null;
  private driverMarker: Marker | null = null;
  private pickupMarker: Marker | null = null;
  private destMarker: Marker | null = null;

  private routePlotted = false;
  private previousStatus: string | null = null;

  private routeSourceId = 'route';
  private routeLayerId = 'route-layer';

  ngOnInit() {
    this.fetchActiveService();
    // Poll active service every 5 seconds to update status/driver info
    this.pollingInterval = setInterval(() => this.fetchActiveService(), 5000);
  }

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnDestroy() {
    if (this.pollingInterval) clearInterval(this.pollingInterval);
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  fetchActiveService() {
    this.servicesService.getActiveService().subscribe({
      next: (service) => {
        this.isLoading = false;
        if (service) {
          if (this.previousStatus && this.previousStatus !== service.status) {
            this.routePlotted = false;
          }
          this.previousStatus = service.status;
          this.activeService = service;

          // Update driver's location marker if they are assigned (with simulated fallback if DB values are not set yet)
          let driverLat = service.driver?.driverProfile?.currentLat
            ? Number(service.driver.driverProfile.currentLat)
            : null;
          let driverLng = service.driver?.driverProfile?.currentLng
            ? Number(service.driver.driverProfile.currentLng)
            : null;

          if (
            service.driver &&
            (driverLat === null || driverLng === null || driverLat === 0)
          ) {
            // Simulated offset of about 300 meters from customer pickup
            driverLat = Number(service.pickupLat) + 0.0025;
            driverLng = Number(service.pickupLng) - 0.0025;
          }

          if (driverLat !== null && driverLng !== null) {
            const vType =
              service.driver?.driverProfile?.vehicles?.[0]?.vehicleType;
            this.updateDriverMarker(driverLat, driverLng, vType);
          }

          this.updateStaticMarkers();
          this.drawRoute();
        } else {
          // If no active service found (completed or cancelled)
          const finishedServiceId = this.activeService?.id;
          if (finishedServiceId) {
            this.router.navigate(['/finalizacion-viaje-ajustado'], {
              queryParams: { serviceId: finishedServiceId },
            });
          } else {
            this.router.navigate(['/mapa-principal']);
          }
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error fetching active service for client:', err);
      },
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

      let driverLat = this.activeService?.driver?.driverProfile?.currentLat
        ? Number(this.activeService.driver.driverProfile.currentLat)
        : null;
      let driverLng = this.activeService?.driver?.driverProfile?.currentLng
        ? Number(this.activeService.driver.driverProfile.currentLng)
        : null;

      if (
        this.activeService?.driver &&
        (driverLat === null || driverLng === null || driverLat === 0)
      ) {
        driverLat = Number(this.activeService.pickupLat) + 0.0025;
        driverLng = Number(this.activeService.pickupLng) - 0.0025;
      }

      if (driverLat !== null && driverLng !== null) {
        const vType =
          this.activeService?.driver?.driverProfile?.vehicles?.[0]?.vehicleType;
        this.updateDriverMarker(driverLat, driverLng, vType);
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

    if (this.driverMarker) {
      this.driverMarker.setLngLat([lng, lat]);
      const iconSpan = this.driverMarker
        .getElement()
        .querySelector('.material-symbols-outlined');
      if (iconSpan) {
        iconSpan.textContent = icon;
      }
    } else {
      const el = document.createElement('div');
      el.className = 'driver-location-marker';
      el.innerHTML = `
        <div style="
          display: flex; align-items: center; justify-content: center;
          width: 38px; height: 38px; border-radius: 50%;  z-index:9;
          background: #C5F6ED; border: 2px solid #121415;
          box-shadow: 0 4px 12px rgba(0,0,0,0.4);
        ">
          <span class="material-symbols-outlined" style="
            color: #121415; font-size: 20px; font-variation-settings: 'FILL' 1;
            display: block; line-height: 1;
          ">${icon}</span>
        </div>
      `;
      this.driverMarker = new Marker({ element: el })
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
            width: 34px; height: 34px; border-radius: 50%;  z-index:10;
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
          .setLngLat([
            Number(this.activeService.pickupLng),
            Number(this.activeService.pickupLat),
          ])
          .addTo(this.map);
      }
    }

    // Destination Marker
    if (this.activeService.status === 'IN_PROGRESS') {
      if (
        !this.destMarker &&
        this.activeService.destinationLat &&
        this.activeService.destinationLng
      ) {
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
          .setLngLat([
            Number(this.activeService.destinationLng),
            Number(this.activeService.destinationLat),
          ])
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

    let driverLat = this.activeService.driver?.driverProfile?.currentLat
      ? Number(this.activeService.driver.driverProfile.currentLat)
      : null;
    let driverLng = this.activeService.driver?.driverProfile?.currentLng
      ? Number(this.activeService.driver.driverProfile.currentLng)
      : null;

    if (
      this.activeService.driver &&
      (driverLat === null || driverLng === null || driverLat === 0)
    ) {
      driverLat = Number(this.activeService.pickupLat) + 0.0025;
      driverLng = Number(this.activeService.pickupLng) - 0.0025;
    }

    if (this.activeService.status === 'ACCEPTED') {
      if (driverLat === null || driverLng === null) return;
      startLat = Number(driverLat);
      startLng = Number(driverLng);
      endLat = Number(this.activeService.pickupLat);
      endLng = Number(this.activeService.pickupLng);
    } else if (this.activeService.status === 'IN_PROGRESS') {
      startLat = Number(this.activeService.pickupLat);
      startLng = Number(this.activeService.pickupLng);
      endLat = Number(this.activeService.destinationLat);
      endLng = Number(this.activeService.destinationLng);
    }

    if (
      startLat === null ||
      startLng === null ||
      endLat === null ||
      endLng === null
    ) {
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
      error: (err) =>
        console.error('Error drawing OSRM route for client:', err),
    });
  }

  private fitMapToBounds(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ) {
    if (!this.map || !this.mapReady) return;
    const minLng = Math.min(lng1, lng2);
    const maxLng = Math.max(lng1, lng2);
    const minLat = Math.min(lat1, lat2);
    const maxLat = Math.max(lat1, lat2);

    this.map.fitBounds(
      [
        [minLng - 0.005, minLat - 0.005],
        [maxLng + 0.005, maxLat + 0.005],
      ],
      { padding: 80 }
    );
  }

  onCancelService() {
    if (!this.activeService) return;

    if (
      confirm('¿Estás seguro de que deseas cancelar la solicitud de servicio?')
    ) {
      this.servicesService
        .updateStatus(this.activeService.id, 'CANCELLED')
        .subscribe({
          next: () => {
            alert('Servicio cancelado correctamente');
            this.router.navigate(['/mapa-principal']);
          },
          error: (err) => {
            alert(err?.error?.message || 'Error al cancelar el servicio');
          },
        });
    }
  }
}

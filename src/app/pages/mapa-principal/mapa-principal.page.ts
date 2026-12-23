import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
import { Subscription, firstValueFrom } from 'rxjs';
import {
  GeolocationService,
  GeolocationState,
} from '../../core/services/geolocation.service';
import { LocationService } from '../../core/services/location.service';
import { ServicesService } from '../../core/services/services.service';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { ClienteNavComponent } from '../../shared/components/cliente-nav/cliente-nav.component';

@Component({
  selector: 'app-mapa-principal',
  templateUrl: './mapa-principal.page.html',
  styleUrls: ['./mapa-principal.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    CommonModule,
    FormsModule,
    AppHeaderComponent,
    ClienteNavComponent,
  ],
})
export class MapaPrincipalPage implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('mapaContainer') mapaContainer!: ElementRef<HTMLDivElement>;

  private geoService = inject(GeolocationService);
  private locationService = inject(LocationService);
  private servicesService = inject(ServicesService);
  private router = inject(Router);
  private http = inject(HttpClient);

  private map: MapLibreMap | null = null;
  private stateSub: Subscription | null = null;
  private mapReady = false;
  private resizeObserver: ResizeObserver | null = null;

  geoState: GeolocationState = this.geoService.currentState;

  // New variables for Week 5 creation flow
  selectedServiceType: 'TRANSPORT' | 'DELIVERY' = 'TRANSPORT';
  destinationAddress: string = '';
  isSubmittingService: boolean = false;

  // Dynamic vehicle options
  selectedVehicleId: string = 'MOTORCYCLE';

  transportVehicles: Array<{
    id: string;
    name: string;
    icon: string;
    description: string;
    basePrice: number;
  }> = [
    {
      id: 'MOTORCYCLE',
      name: 'Moto',
      icon: 'two_wheeler',
      description: 'Rápido y económico',
      basePrice: 4500,
    },
    {
      id: 'CAR',
      name: 'Particular',
      icon: 'directions_car',
      description: 'Cómodo y seguro',
      basePrice: 7500,
    },
    {
      id: 'TAXI',
      name: 'Taxi',
      icon: 'local_taxi',
      description: 'Taxi convencional',
      basePrice: 12500,
    },
  ];

  deliveryVehicles: Array<{
    id: string;
    name: string;
    icon: string;
    description: string;
    basePrice: number;
  }> = [
    {
      id: 'BICYCLE',
      name: 'Bicicleta',
      icon: 'pedal_bike',
      description: 'Envíos ecológicos',
      basePrice: 3000,
    },
    {
      id: 'MOTORCYCLE',
      name: 'Moto',
      icon: 'two_wheeler',
      description: 'Envíos rápidos',
      basePrice: 4000,
    },
    {
      id: 'TRUCK',
      name: 'Camión',
      icon: 'local_shipping',
      description: 'Carga pesada',
      basePrice: 20000,
    },
  ];

  // Address suggestions
  suggestions: any[] = [];
  selectedDestinationLat: number | null = null;
  selectedDestinationLng: number | null = null;
  private searchTimeout: any = null;
  private destMarker: Marker | null = null;

  ngOnInit() {
    // Check if user already has an active service. If so, redirect to active page
    this.servicesService.getActiveService().subscribe((active) => {
      if (active) {
        this.router.navigate(['/viaje-en-curso-cliente']);
      }
    });

    this.stateSub = this.geoService.state$.subscribe((state) => {
      this.geoState = state;
      if (state.status === 'success' && state.latitude && state.longitude) {
        this.centerMapOnPosition(state.latitude, state.longitude);
      }
    });
    // Init geolocation (check permissions → request → get position)
    this.geoService.init();
  }

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnDestroy() {
    this.stateSub?.unsubscribe();
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
    this.destMarker = null;
  }

  private initMap() {
    if (!this.mapaContainer?.nativeElement) return;

    this.map = new MapLibreMap({
      container: this.mapaContainer.nativeElement,
      style: 'https://tiles.openfreemap.org/styles/dark',
      center: [-77.1315, 1.6045], // Default: La Unión, Nariño, Colombia
      zoom: 13,
      maxZoom: 20, // Limit zoom to avoid loading non-existent tiles (which turn black)
      attributionControl: false,
    });

    // Automatically trigger map resizing when the parent container sizes itself
    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) {
        this.map.resize();
      }
    });
    this.resizeObserver.observe(this.mapaContainer.nativeElement);

    this.map.on('load', () => {
      this.mapReady = true;
      this.map?.resize();
      // If we already have a location, center immediately
      const s = this.geoService.currentState;
      if (s.status === 'success' && s.latitude && s.longitude) {
        this.centerMapOnPosition(s.latitude, s.longitude);
      }
    });
  }

  private userMarker: any = null;
  private userPopup: Popup | null = null;

  private centerMapOnPosition(lat: number, lng: number) {
    if (!this.map || !this.mapReady) return;

    this.map.setCenter([lng, lat]);
    this.map.setZoom(15);

    const coordsStr = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    if (this.userMarker) {
      this.userMarker.setLngLat([lng, lat]);
      if (this.userPopup) {
        this.userPopup.setHTML(this.getPopupHTML(coordsStr));
      }
    } else {
      const el = document.createElement('div');
      el.className = 'user-location-marker';
      el.innerHTML = `
        <div style="
          width: 20px; height: 20px; border-radius: 50%;
          background: #C5F6ED; border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(197,246,237,0.4), 0 4px 12px rgba(0,0,0,0.4);
        "></div>
      `;

      this.userPopup = new Popup({
        offset: 15,
        closeButton: false,
        closeOnClick: true,
        className: 'custom-user-popup',
      }).setHTML(this.getPopupHTML(coordsStr));

      this.userMarker = new Marker({ element: el })
        .setLngLat([lng, lat])
        .setPopup(this.userPopup)
        .addTo(this.map!);
    }
  }

  private getPopupHTML(coords: string): string {
    return `
      <div style="
        display: flex;
        align-items: center;
        gap: 6px;
        background: rgba(0, 0, 0, 0.85);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 12px;
        padding: 6px 10px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      ">
        <span class="material-symbols-outlined" style="color:#C5F6ED; font-size: 14px; font-variation-settings: 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24;">my_location</span>
        <span style="font-family: 'Inter', sans-serif; font-size: 11px; color: #E2E8F0; font-weight: 500; white-space: nowrap;">${coords}</span>
      </div>
    `;
  }

  onRefreshLocation() {
    this.geoService.refreshLocation();
  }

  enableMockLocation() {
    this.geoService.useMockLocation();
  }

  get isLoading(): boolean {
    return this.geoState.status === 'loading';
  }

  get hasError(): boolean {
    return this.geoState.status === 'error';
  }

  get isPermissionDenied(): boolean {
    return ['denied', 'blocked', 'unavailable'].includes(
      this.geoState.permission
    );
  }

  get locationCoords(): string {
    if (this.geoState.latitude && this.geoState.longitude) {
      return `${this.geoState.latitude.toFixed(
        5
      )}, ${this.geoState.longitude.toFixed(5)}`;
    }
    return '';
  }

  setServiceType(type: 'TRANSPORT' | 'DELIVERY') {
    this.selectedServiceType = type;
    this.selectedVehicleId = type === 'TRANSPORT' ? 'MOTORCYCLE' : 'BICYCLE';
  }

  get currentVehicles() {
    return this.selectedServiceType === 'TRANSPORT'
      ? this.transportVehicles
      : this.deliveryVehicles;
  }

  get estimatedPrice(): number {
    const selectedVeh = this.currentVehicles.find(
      (v) => v.id === this.selectedVehicleId
    );
    return selectedVeh
      ? selectedVeh.basePrice
      : this.selectedServiceType === 'TRANSPORT'
      ? 4500
      : 3000;
  }

  selectVehicle(vehicleId: string) {
    this.selectedVehicleId = vehicleId;
  }

  onDestinationInputChange() {
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }

    const query = this.destinationAddress.trim();
    if (query.length < 3) {
      this.suggestions = [];
      return;
    }

    this.searchTimeout = setTimeout(async () => {
      try {
        this.suggestions = await this.searchNarinoPlaces(query, 7);
      } catch (err) {
        console.error('Error fetching suggestions:', err);
      }
    }, 400); // 400ms debounce
  }

  private buildNarinoSearchUrl(rawQuery: string, limit: number): string {
    const trimmed = rawQuery.trim();
    const lower = trimmed.toLowerCase();
    const qualifiedQuery =
      lower.includes('nariño') || lower.includes('narino')
        ? trimmed
        : `${trimmed}, Nariño, Colombia`;
    const encoded = encodeURIComponent(qualifiedQuery);
    return `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=${limit}&countrycodes=co&viewbox=-79.1,2.7,-76.8,0.3&bounded=1&addressdetails=1`;
  }

  private async searchNarinoPlaces(rawQuery: string, limit = 7): Promise<any[]> {
    const primary = await firstValueFrom(
      this.http.get<any[]>(this.buildNarinoSearchUrl(rawQuery, limit))
    );
    if (primary && primary.length > 0) {
      return primary;
    }

    // Muchas veredas rurales en OpenStreetMap están registradas sin el prefijo "Vereda"
    const withoutVereda = rawQuery.replace(/\bvereda\s+/gi, '').trim();
    if (withoutVereda && withoutVereda !== rawQuery.trim()) {
      const fallback = await firstValueFrom(
        this.http.get<any[]>(this.buildNarinoSearchUrl(withoutVereda, limit))
      );
      return fallback || [];
    }

    return [];
  }

  selectSuggestion(suggestion: any) {
    this.destinationAddress = suggestion.display_name;
    this.selectedDestinationLat = parseFloat(suggestion.lat);
    this.selectedDestinationLng = parseFloat(suggestion.lon);
    this.suggestions = [];

    // Put a destination marker on the map!
    this.updateDestinationMarker(
      this.selectedDestinationLat,
      this.selectedDestinationLng
    );
  }

  private updateDestinationMarker(lat: number, lng: number) {
    if (!this.map || !this.mapReady) return;

    if (this.destMarker) {
      this.destMarker.setLngLat([lng, lat]);
    } else {
      const el = document.createElement('div');
      el.className = 'dest-location-marker';
      el.innerHTML = `
        <div style="
          width: 20px; height: 20px; border-radius: 50%;
          background: #ff3b30; border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(255,59,48,0.4), 0 4px 12px rgba(0,0,0,0.4);
        "></div>
      `;

      this.destMarker = new Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(this.map!);
    }

    // Fit map to show both user and destination marker
    const userLat = this.geoState.latitude;
    const userLng = this.geoState.longitude;
    if (userLat && userLng) {
      const minLng = Math.min(userLng, lng);
      const maxLng = Math.max(userLng, lng);
      const minLat = Math.min(userLat, lat);
      const maxLat = Math.max(userLat, lat);

      this.map.fitBounds(
        [
          [minLng - 0.005, minLat - 0.005],
          [maxLng + 0.005, maxLat + 0.005],
        ],
        { padding: 80 }
      );
    } else {
      this.map.setCenter([lng, lat]);
      this.map.setZoom(15);
    }
  }

  async onConfirmService() {
    if (!this.destinationAddress || this.destinationAddress.trim() === '') {
      alert('Por favor ingresa una dirección de destino');
      return;
    }

    this.isSubmittingService = true;

    // Use current coordinates or default La Unión, Nariño coords
    const currentLat = this.geoState.latitude || 1.6045;
    const currentLng = this.geoState.longitude || -77.1315;

    let destLat = this.selectedDestinationLat || currentLat + 0.01;
    let destLng = this.selectedDestinationLng || currentLng + 0.01;

    if (!this.selectedDestinationLat) {
      try {
        // OpenStreetMap Nominatim geocoding en todo Nariño (incluye veredas rurales)
        const response = await this.searchNarinoPlaces(this.destinationAddress, 1);
        if (response.length > 0) {
          destLat = parseFloat(response[0].lat);
          destLng = parseFloat(response[0].lon);
        }
      } catch (err) {
        console.warn(
          'CORS or search failure, falling back to offset coordinates:',
          err
        );
      }
    }

    // Try reverse geocoding to get a real pickup address instead of placeholder
    let pickupAddress = 'Ubicación actual del cliente';
    try {
      const response = await this.http
        .get<any>(
          `https://nominatim.openstreetmap.org/reverse?lat=${currentLat}&lon=${currentLng}&format=json`
        )
        .toPromise();
      if (response && response.display_name) {
        const parts = response.display_name.split(',');
        if (parts.length > 2) {
          pickupAddress = parts.slice(0, 3).join(',').trim();
        } else {
          pickupAddress = response.display_name;
        }
      }
    } catch (err) {
      console.warn(
        'Reverse geocoding failed, using fallback pickup address:',
        err
      );
    }

    // Call service creation endpoint
    this.servicesService
      .createService({
        serviceType: this.selectedServiceType,
        pickupAddress: pickupAddress,
        pickupLat: currentLat,
        pickupLng: currentLng,
        destinationAddress: this.destinationAddress,
        destinationLat: destLat,
        destinationLng: destLng,
        referenceNotes: '',
        estimatedPrice: this.estimatedPrice,
      })
      .subscribe({
        next: (createdService) => {
          this.isSubmittingService = false;
          this.router.navigate(['/viaje-en-curso-cliente']);
        },
        error: (error) => {
          this.isSubmittingService = false;
          alert(
            error?.error?.message || 'Error al crear la solicitud de servicio'
          );
        },
      });
  }
}

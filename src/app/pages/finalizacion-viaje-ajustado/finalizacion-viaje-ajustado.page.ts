import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { ServicesService, Service } from '../../core/services/services.service';

@Component({
  selector: 'app-finalizacion-viaje-ajustado',
  templateUrl: './finalizacion-viaje-ajustado.page.html',
  styleUrls: ['./finalizacion-viaje-ajustado.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, FormsModule],
})
export class FinalizacionViajeAjustadoPage implements OnInit {
  private servicesService = inject(ServicesService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  service: Service | null = null;
  isLoading = true;
  isSubmittingRating = false;

  // Star rating
  selectedRating: number = 5;
  stars = [1, 2, 3, 4, 5];
  ratingComment = '';
  rated = false;

  finalPrice: number = 18200;
  distanceKm: string = '8.4 km';
  durationMin: string = '24 min';
  driverName: string = 'Carlos Martínez';
  driverVehicle: string = 'Chevrolet Sail • KMW-942';
  driverRating: number = 4.9;
  driverPhotoUrl: string | null = null;
  pickupAddress: string = 'Calle 18 #24-15';
  destinationAddress: string = 'CC Único, Pasto';

  errorMessage: string | null = null;
  successMessage: string | null = null;

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const serviceId = params['serviceId'];
      if (serviceId) {
        this.loadService(serviceId);
      } else {
        this.loadLatestCompletedService();
      }
    });
  }

  loadService(id: string) {
    this.isLoading = true;
    this.servicesService.getServiceById(id).subscribe({
      next: (svc) => {
        this.service = svc;
        this.populateFromService(svc);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching service for rating:', err);
        this.loadLatestCompletedService();
      },
    });
  }

  loadLatestCompletedService() {
    this.isLoading = true;
    this.servicesService.getMyServices().subscribe({
      next: (services) => {
        if (services && services.length > 0) {
          const completed =
            services.find((s) => s.status === 'COMPLETED') || services[0];
          this.service = completed;
          this.populateFromService(completed);
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  private populateFromService(svc: Service) {
    this.finalPrice = svc.finalPrice || svc.estimatedPrice || 18200;
    this.pickupAddress = svc.pickupAddress || this.pickupAddress;
    this.destinationAddress = svc.destinationAddress || this.destinationAddress;

    if (svc.driver) {
      this.driverName =
        `${svc.driver.firstName || ''} ${svc.driver.lastName || ''}`.trim() ||
        this.driverName;
      if (svc.driver.profilePhotoUrl) {
        this.driverPhotoUrl = svc.driver.profilePhotoUrl;
      }
      if (svc.driver.driverProfile?.vehicles?.[0]) {
        const v = svc.driver.driverProfile.vehicles[0];
        this.driverVehicle = `${v.brand || ''} ${v.model || ''} • ${
          v.plate || ''
        }`.trim();
      }
      if (svc.driver.averageRating) {
        this.driverRating = Number(svc.driver.averageRating);
      }
    }

    if (
      svc.pickupLat &&
      svc.pickupLng &&
      svc.destinationLat &&
      svc.destinationLng
    ) {
      const dist = this.calculateDistance(
        Number(svc.pickupLat),
        Number(svc.pickupLng),
        Number(svc.destinationLat),
        Number(svc.destinationLng)
      );
      this.distanceKm = `${dist.toFixed(1)} km`;
      this.durationMin = `${Math.max(5, Math.round(dist * 2.5))} min`;
    }
  }

  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  setRating(star: number) {
    this.selectedRating = star;
  }

  onConfirmarYCalificar() {
    if (!this.service) {
      this.router.navigate(['/mapa-principal']);
      return;
    }

    this.isSubmittingRating = true;
    this.errorMessage = null;

    this.servicesService
      .rateService(this.service.id, this.selectedRating, this.ratingComment)
      .subscribe({
        next: () => {
          this.isSubmittingRating = false;
          this.rated = true;
          this.successMessage = '¡Gracias por calificar tu viaje!';
          setTimeout(() => this.router.navigate(['/mapa-principal']), 1500);
        },
        error: (err) => {
          console.error('Error rating service:', err);
          this.isSubmittingRating = false;
          // Even if rating fails or already rated, navigate to home
          this.router.navigate(['/mapa-principal']);
        },
      });
  }
}

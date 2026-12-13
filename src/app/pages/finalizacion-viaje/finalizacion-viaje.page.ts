import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { ServicesService, Service } from '../../core/services/services.service';

@Component({
  selector: 'app-finalizacion-viaje',
  templateUrl: './finalizacion-viaje.page.html',
  styleUrls: ['./finalizacion-viaje.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, FormsModule],
})
export class FinalizacionViajePage implements OnInit {
  private servicesService = inject(ServicesService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  service: Service | null = null;
  isLoading = true;
  isCompleting = false;

  finalPrice: number = 18500;
  distanceKm: string = '5.2 km';
  durationMin: string = '14 min';
  errorMessage: string | null = null;

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const serviceId = params['serviceId'];
      if (serviceId) {
        this.loadServiceById(serviceId);
      } else {
        this.loadActiveService();
      }
    });
  }

  loadServiceById(id: string) {
    this.isLoading = true;
    this.servicesService.getServiceById(id).subscribe({
      next: (svc) => {
        this.service = svc;
        this.populateServiceData(svc);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching service:', err);
        this.loadActiveService();
      },
    });
  }

  loadActiveService() {
    this.isLoading = true;
    this.servicesService.getActiveService().subscribe({
      next: (svc) => {
        if (svc) {
          this.service = svc;
          this.populateServiceData(svc);
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching active service:', err);
        this.isLoading = false;
      },
    });
  }

  private populateServiceData(svc: Service) {
    this.finalPrice = svc.finalPrice || svc.estimatedPrice || 18500;

    // Approximate distance if coordinates exist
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
      const estMinutes = Math.max(5, Math.round(dist * 2.5));
      this.durationMin = `${estMinutes} min`;
    }
  }

  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  onConfirmarFinalizar() {
    if (!this.service || this.isCompleting) {
      if (!this.service) {
        this.router.navigate(['/dashboard-conductor']);
      }
      return;
    }

    // If service is already completed, just redirect
    if (this.service.status === 'COMPLETED') {
      this.router.navigate(['/dashboard-conductor']);
      return;
    }

    this.isCompleting = true;
    this.errorMessage = null;

    this.servicesService
      .completeService(this.service.id, this.finalPrice)
      .subscribe({
        next: () => {
          this.isCompleting = false;
          this.router.navigate(['/dashboard-conductor']);
        },
        error: (err) => {
          console.error('Error completing service:', err);
          this.isCompleting = false;
          // If it was already completed, take user back to dashboard
          if (
            err?.error?.message?.includes('completado') ||
            err?.error?.message?.includes('finalizado')
          ) {
            this.router.navigate(['/dashboard-conductor']);
          } else {
            this.errorMessage =
              err?.error?.message || 'Error al completar el servicio';
          }
        },
      });
  }
}

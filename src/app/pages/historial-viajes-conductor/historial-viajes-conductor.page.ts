import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { ConductorNavComponent } from '../../shared/components/conductor-nav/conductor-nav.component';
import { HistoryService } from '../../core/services/history.service';
import { AuthService } from '../../core/services/auth.service';
import { Service } from '../../core/services/services.service';

@Component({
  selector: 'app-historial-viajes-conductor',
  templateUrl: './historial-viajes-conductor.page.html',
  styleUrls: ['./historial-viajes-conductor.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, ConductorNavComponent],
})
export class HistorialViajesConductorPage implements OnInit {
  private historyService = inject(HistoryService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  services: Service[] = [];
  filteredServices: Service[] = [];
  selectedType: string = '';
  loading: boolean = true;

  // Stats
  totalEarnings: number = 0;
  completedTripsCount: number = 0;
  driverRating: number = 5.0;

  ngOnInit() {
    this.loadHistory();
    this.loadStats();
  }

  loadHistory() {
    this.loading = true;
    this.historyService.getHistory().subscribe({
      next: (data) => {
        this.services = (data || []).sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        // Calculate total earnings (subtracting commission)
        this.totalEarnings = this.services
          .filter((s) => s.status === 'COMPLETED')
          .reduce((sum, s) => {
            const price = Number(s.finalPrice || s.estimatedPrice || 0);
            const commission = (s.commissions || []).reduce(
              (cSum, comm) => cSum + Number(comm.commissionAmount || 0),
              0
            );
            return sum + (price - commission);
          }, 0);

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading driver travel history:', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  getNetEarnings(s: Service): number {
    const price = Number(s.finalPrice || s.estimatedPrice || 0);
    if (s.status !== 'COMPLETED') return price;
    const commission = (s.commissions || []).reduce(
      (cSum, comm) => cSum + Number(comm.commissionAmount || 0),
      0
    );
    return price - commission;
  }

  loadStats() {
    this.authService.getDriverStats().subscribe({
      next: (stats) => {
        this.completedTripsCount = stats.completedTrips;
        this.driverRating = stats.averageRating;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading driver stats:', err);
      },
    });
  }

  filterType(type: string) {
    this.selectedType = type;
    this.applyFilter();
  }

  applyFilter() {
    if (!this.selectedType) {
      this.filteredServices = this.services;
    } else {
      this.filteredServices = this.services.filter(
        (s) => s.serviceType === this.selectedType
      );
    }
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent } from '@ionic/angular/standalone';
import { HistoryService } from '../../core/services/history.service';
import { Service } from '../../core/services/services.service';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { ClienteNavComponent } from '../../shared/components/cliente-nav/cliente-nav.component';

@Component({
  selector: 'app-historial-viajes',
  templateUrl: './historial-viajes.page.html',
  styleUrls: ['./historial-viajes.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule, AppHeaderComponent, ClienteNavComponent],
})
export class HistorialViajesPage implements OnInit {
  private historyService = inject(HistoryService);

  services: Service[] = [];
  filteredServices: Service[] = [];
  selectedType: string = '';
  loading: boolean = true;
  selectedTrip: Service | null = null;

  ngOnInit() {
    this.loadHistory();
  }

  loadHistory() {
    this.loading = true;
    this.historyService.getHistory().subscribe({
      next: (data) => {
        this.services = (data || []).sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.applyFilter();
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading client travel history:', err);
        this.loading = false;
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

  openTripDetail(trip: Service) {
    this.selectedTrip = trip;
  }

  closeTripDetail() {
    this.selectedTrip = null;
  }

  getStatusLabel(status: string): string {
    if (status === 'COMPLETED') {
      return 'Completado';
    }
    if (status === 'CANCELLED') {
      return 'Cancelado';
    }
    if (status === 'IN_PROGRESS') {
      return 'En curso';
    }
    if (status === 'ACCEPTED') {
      return 'Aceptado';
    }
    if (status === 'PENDING') {
      return 'Pendiente';
    }
    return status;
  }

  getStatusBadgeClasses(status: string, variant: 'card' | 'modal' = 'card'): string {
    if (variant === 'modal') {
      if (status === 'COMPLETED') {
        return 'bg-emerald-500/15 text-emerald-300';
      }
      if (status === 'CANCELLED') {
        return 'bg-rose-500/15 text-rose-300';
      }
      return 'bg-white/10 text-zinc-300';
    }

    if (status === 'COMPLETED') {
      return 'bg-primary/10 text-primary border-primary/20';
    }
    if (status === 'CANCELLED') {
      return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    }
    return 'bg-white/10 text-on-surface-variant border-white/10';
  }
}

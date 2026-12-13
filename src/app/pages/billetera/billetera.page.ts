import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { ConductorNavComponent } from '../../shared/components/conductor-nav/conductor-nav.component';
import {
  WalletService,
  WalletInfo,
  DriverRecharge,
  WalletMovement,
} from '../../core/services/wallet.service';

@Component({
  selector: 'app-billetera',
  templateUrl: './billetera.page.html',
  styleUrls: ['./billetera.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, ConductorNavComponent],
})
export class BilleteraPage implements OnInit {
  private walletService = inject(WalletService);

  walletInfo: WalletInfo | null = null;
  recharges: DriverRecharge[] = [];
  movements: WalletMovement[] = [];
  activeTab: 'movements' | 'recharges' = 'movements';
  loading = false;
  errorMessage = '';

  ngOnInit() {
    this.loadWalletData();
  }

  ionViewWillEnter() {
    this.loadWalletData();
  }

  loadWalletData() {
    this.loading = true;
    this.errorMessage = '';

    this.walletService.getWallet().subscribe({
      next: (info) => {
        this.walletInfo = info;
      },
      error: (err) => {
        console.error('Error loading wallet info:', err);
        this.errorMessage = 'No se pudo cargar el saldo';
      },
    });

    this.walletService.getWalletMovements().subscribe({
      next: (movementsList) => {
        this.movements = movementsList.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      },
      error: (err) => {
        console.error('Error loading movements:', err);
      },
    });

    this.walletService.getMyRecharges().subscribe({
      next: (rechargesList) => {
        // Ordenar por fecha de creación descendente para mostrar las más recientes primero
        this.recharges = rechargesList.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading recharges:', err);
        this.loading = false;
      },
    });
  }

  get lastUpdateState() {
    if (this.recharges && this.recharges.length > 0) {
      const last = this.recharges[0];
      const isApproved = last.status === 'APPROVED';
      const isPending = last.status === 'PENDING';
      const date = new Date(last.createdAt);
      
      let text = '';
      let icon = '';
      let color = '';
      
      if (isApproved) {
        text = `Última recarga aprobada ${this.getRelativeTime(date)}`;
        icon = 'check_circle';
        color = '#c5f6ed';
      } else if (isPending) {
        text = `Recarga pendiente ${this.getRelativeTime(date)}`;
        icon = 'schedule';
        color = '#ffd54f';
      } else {
        text = `Última recarga rechazada ${this.getRelativeTime(date)}`;
        icon = 'cancel';
        color = '#ffb0b0';
      }
      
      return { text, icon, color };
    }
    return {
      text: 'Saldo al día',
      icon: 'check_circle',
      color: '#c5f6ed'
    };
  }

  private getRelativeTime(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'hace un momento';
    if (diffMins < 60) return `hace ${diffMins} min`;
    if (diffHours < 24) return `hace ${diffHours} hr`;
    if (diffDays === 1) return 'ayer';
    if (diffDays < 7) return `hace ${diffDays} días`;
    
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
}

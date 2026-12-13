import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import {
  WalletService,
  RechargePaymentMethod,
} from '../../core/services/wallet.service';

@Component({
  selector: 'app-recarga-saldo',
  templateUrl: './recarga-saldo.page.html',
  styleUrls: ['./recarga-saldo.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule],
})
export class RecargaSaldoPage implements OnInit {
  private walletService = inject(WalletService);
  private router = inject(Router);

  paymentMethods!: RechargePaymentMethod[];
  selectedMethod: RechargePaymentMethod | null = null;
  loading = false;

  ngOnInit() {
    this.loadPaymentMethods();
  }

  loadPaymentMethods() {
    this.loading = true;
    this.walletService.getPaymentMethods().subscribe({
      next: (methods) => {
        this.paymentMethods = methods || [];
        if (methods.length > 0) {
          this.selectedMethod = methods[0];
        }
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading payment methods:', err);
        this.loading = false;
      },
    });
  }

  selectMethod(method: RechargePaymentMethod) {
    this.selectedMethod = method;
  }

  copyToClipboard(text: string) {
    if (text) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          alert('Copiado al portapapeles');
        })
        .catch((err) => {
          console.error('Could not copy text: ', err);
        });
    }
  }

  goToUpload() {
    this.router.navigate(['/subir-comprobante']);
  }
}

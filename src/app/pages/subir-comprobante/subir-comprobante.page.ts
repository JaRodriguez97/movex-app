import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { WalletService, RechargePaymentMethod } from '../../core/services/wallet.service';

@Component({
  selector: 'app-subir-comprobante',
  templateUrl: './subir-comprobante.page.html',
  styleUrls: ['./subir-comprobante.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, FormsModule]
})
export class SubirComprobantePage implements OnInit {
  private walletService = inject(WalletService);
  private router = inject(Router);

  paymentMethods: RechargePaymentMethod[] = [];
  selectedMethodId = '';
  
  // Amount selection
  amountPresets = [10000, 20000, 50000, 100000];
  selectedAmount: number | null = null;
  customAmount: string = '';

  // File upload
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  fileName: string = '';
  isPdf = false;

  // Extra fields
  paymentReference = '';
  driverNotes = '';

  loading = false;
  errorMessage = '';

  ngOnInit() {
    this.loadPaymentMethods();
  }

  loadPaymentMethods() {
    this.walletService.getPaymentMethods().subscribe({
      next: (methods) => {
        this.paymentMethods = methods;
        if (!this.selectedMethodId && methods.length > 0) {
          this.selectedMethodId = methods[0].id;
        }
      },
      error: (err) => {
        console.error('Error loading payment methods:', err);
      }
    });
  }

  selectPreset(amount: number) {
    this.selectedAmount = amount;
    this.customAmount = '';
  }

  onCustomAmountChange() {
    this.selectedAmount = null;
  }

  getFinalAmount(): number {
    if (this.selectedAmount !== null) {
      return this.selectedAmount;
    }
    if (!this.customAmount) {
      return 0;
    }
    const amountStr = String(this.customAmount);
    const parsed = parseFloat(amountStr.replace(/[^0-9]/g, ''));
    return isNaN(parsed) ? 0 : parsed;
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Validaciones
      const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
      if (!allowedMimeTypes.includes(file.type)) {
        alert('Formato de archivo no válido. Solo se permiten imágenes (JPG, PNG, WebP) o PDFs.');
        return;
      }

      // Límite de 50MB (los archivos grandes se comprimirán en el backend)
      const maxSize = 50 * 1024 * 1024;
      if (file.size > maxSize) {
        alert('El archivo supera el tamaño máximo permitido (50MB).');
        return;
      }

      this.selectedFile = file;
      this.fileName = file.name;
      this.isPdf = file.type === 'application/pdf';

      if (this.isPdf) {
        this.previewUrl = null; // No preview for PDF
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          this.previewUrl = reader.result as string;
        };
        reader.readAsDataURL(file);
      }
    }
  }

  removeFile(event?: Event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    this.selectedFile = null;
    this.previewUrl = null;
    this.fileName = '';
    this.isPdf = false;
  }

  confirmRecharge() {
    const finalAmount = this.getFinalAmount();

    if (finalAmount <= 0) {
      alert('Por favor selecciona o ingresa un monto válido para recargar.');
      return;
    }

    if (!this.selectedMethodId) {
      alert('Por favor selecciona una entidad bancaria.');
      return;
    }

    if (!this.selectedFile) {
      alert('Por favor anexa el comprobante de transferencia.');
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const formData = new FormData();
    formData.append('amount', finalAmount.toString());
    formData.append('paymentMethodId', this.selectedMethodId);
    formData.append('transferDate', new Date().toISOString());
    formData.append('paymentReference', this.paymentReference);
    formData.append('driverNotes', this.driverNotes);
    formData.append('receipt', this.selectedFile);

    this.walletService.createRecharge(formData).subscribe({
      next: (res) => {
        this.loading = false;
        alert('Solicitud de recarga enviada con éxito.');
        this.router.navigate(['/billetera']);
      },
      error: (err) => {
        console.error('Error submitting recharge:', err);
        this.loading = false;
        this.errorMessage = err.error?.message || 'Error al enviar la solicitud';
        alert(this.errorMessage);
      }
    });
  }
}

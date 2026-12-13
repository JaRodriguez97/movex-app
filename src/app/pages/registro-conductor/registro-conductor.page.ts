import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { AuthService } from '../../core/services/auth.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';

export type VehicleType = 'CAR' | 'MOTORCYCLE' | 'BICYCLE' | 'TRUCK' | 'TAXI';

@Component({
  selector: 'app-registro-conductor',
  templateUrl: './registro-conductor.page.html',
  styleUrls: ['./registro-conductor.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, ReactiveFormsModule]
})
export class RegistroConductorPage {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private errorHandler = inject(ErrorHandlerService);
  private router = inject(Router);

  registerForm: FormGroup = this.fb.group({
    fullName: ['', [Validators.required]],
    phone: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    vehicleType: ['', [Validators.required]],
    serviceType: ['DELIVERY', [Validators.required]]
  });

  errorMessage: string | null = null;
  isServerError = false;
  successMessage: string | null = null;
  isLoading = false;
  showPassword = false;

  uploadedFiles: { [key: string]: File } = {};

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  get filteredVehicles(): { type: VehicleType; label: string; icon: string }[] {
    const serviceType = this.registerForm.get('serviceType')?.value;
    if (serviceType === 'DELIVERY') {
      return [
        { type: 'BICYCLE', label: 'Bicicleta', icon: 'pedal_bike' },
        { type: 'MOTORCYCLE', label: 'Moto', icon: 'two_wheeler' },
        { type: 'TRUCK', label: 'Camión', icon: 'local_shipping' }
      ];
    } else if (serviceType === 'TRANSPORT') {
      return [
        { type: 'MOTORCYCLE', label: 'Moto', icon: 'two_wheeler' },
        { type: 'CAR', label: 'Particular', icon: 'directions_car' },
        { type: 'TAXI', label: 'Taxi', icon: 'local_taxi' }
      ];
    }
    return [];
  }

  get hasUploadedFiles(): boolean {
    return Object.keys(this.uploadedFiles).length > 0;
  }

  get requiredDocuments() {
    const vehicleType = this.registerForm.get('vehicleType')?.value;
    if (vehicleType === 'BICYCLE') {
      return [
        { type: 'BICYCLE_SERIAL', label: 'Serial de la Bicicleta (Foto)', icon: 'pedal_bike' }
      ];
    }
    
    const docs = [
      { type: 'VEHICLE_CARD', label: 'Tarjeta de Propiedad', icon: 'directions_car' },
      { type: 'SOAT', label: 'SOAT', icon: 'health_and_safety' },
      { type: 'TECHNICAL_REVIEW', label: 'Tecnomecánica', icon: 'build' },
      { type: 'DRIVER_LICENSE', label: 'Licencia de Conducción', icon: 'id_card' }
    ];

    if (vehicleType === 'TAXI') {
      docs.push({ type: 'TAXI_LICENSE', label: 'Licencia Especial de Taxista', icon: 'badge' });
    }

    return docs;
  }

  trackByFn(index: number, item: any) {
    return item.type;
  }

  get missingRequirements(): string[] {
    const list: string[] = [];
    const form = this.registerForm;

    const rawName = (form.get('fullName')?.value || '').trim();
    const nameWords = rawName.split(/\s+/).filter(Boolean);
    if (form.get('fullName')?.invalid || nameWords.length < 2) {
      list.push('Nombre completo (mínimo 1 nombre y 1 apellido)');
    }
    if (form.get('phone')?.invalid) {
      list.push('Celular (10 dígitos)');
    }
    if (form.get('email')?.invalid) {
      list.push('Correo electrónico válido');
    }
    if (form.get('password')?.invalid) {
      list.push('Contraseña (mínimo 6 caracteres)');
    }
    if (!form.get('vehicleType')?.value) {
      list.push('Seleccionar un tipo de vehículo');
    } else {
      const reqDocs = this.requiredDocuments;
      for (const doc of reqDocs) {
        if (!this.uploadedFiles[doc.type]) {
          list.push(`Subir archivo: ${doc.label}`);
        }
      }
    }

    return list;
  }

  setVehicleType(type: VehicleType) {
    if (this.hasUploadedFiles) return;
    this.registerForm.patchValue({ vehicleType: type });
  }

  setServiceType(type: 'DELIVERY' | 'TRANSPORT') {
    if (this.hasUploadedFiles) return;
    this.registerForm.patchValue({ serviceType: type, vehicleType: '' });
  }

  removeFile(documentType: string) {
    if (this.uploadedFiles[documentType]) {
      delete this.uploadedFiles[documentType];
      console.log(`[Upload] File removed for ${documentType}. Remaining:`, this.uploadedFiles);
    }
  }

  onFileSelected(event: any, documentType: string) {
    const file = event.target.files?.[0];
    if (!file) {
      console.log(`[Upload] File selection cancelled for: ${documentType}`);
      return;
    }

    console.log(`[Upload] File selected for ${documentType}:`, { name: file.name, size: file.size, type: file.type });

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      console.warn(`[Upload] Invalid file type: ${file.type}`);
      this.errorMessage = 'Formato no permitido. Solo se aceptan imágenes (JPG, PNG, WebP) o archivos PDF.';
      event.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      console.warn(`[Upload] File exceeds maximum size: ${file.size}`);
      this.errorMessage = 'El archivo supera el tamaño máximo permitido de 10MB.';
      event.target.value = '';
      return;
    }

    this.uploadedFiles[documentType] = file;
    this.errorMessage = null;
  }

  onSubmit() {
    if (this.registerForm.invalid || this.missingRequirements.length > 0) {
      this.registerForm.markAllAsTouched();
      this.isServerError = false;
      this.errorMessage = `Falta completar: ${this.missingRequirements[0] || 'campos obligatorios'}.`;
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.isServerError = false;
    this.successMessage = null;

    const { fullName, phone, email, password, serviceType, vehicleType } = this.registerForm.value;

    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    const formattedPhone = '+57' + phone.trim();

    const documentNumber = 'DOC-' + Math.floor(100000 + Math.random() * 900000);
    const licenseNumber = 'LIC-' + Math.floor(100000 + Math.random() * 900000);

    const formData = new FormData();
    formData.append('firstName', firstName);
    formData.append('lastName', lastName);
    formData.append('phone', formattedPhone);
    formData.append('email', email.trim());
    formData.append('password', password);
    formData.append('serviceType', serviceType);
    formData.append('vehicleType', vehicleType);
    formData.append('documentNumber', documentNumber);
    formData.append('licenseNumber', licenseNumber);

    Object.entries(this.uploadedFiles).forEach(([key, file]) => {
      formData.append(key, file, file.name);
    });

    this.authService.registerDriver(formData).subscribe({
      next: () => {
        this.isLoading = false;
        this.successMessage = '¡Registro exitoso! Tu cuenta está en estado PENDIENTE de verificación. Redirigiendo...';
        localStorage.setItem('movex_last_role', 'DRIVER');
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 3000);
      },
      error: (err) => {
        this.isLoading = false;
        const parsed = this.errorHandler.parseError(
          err,
          'Error al registrarse como conductor.'
        );
        this.errorMessage = parsed.message;
        this.isServerError = parsed.isServerError;
      }
    });
  }
}

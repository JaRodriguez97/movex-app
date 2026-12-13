import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { ConductorNavComponent } from '../../shared/components/conductor-nav/conductor-nav.component';
import { AuthService } from '../../core/services/auth.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { DriverDocCard } from '../../core/models/profile.models';

@Component({
  selector: 'app-perfil-conductor',
  templateUrl: './perfil-conductor.page.html',
  styleUrls: ['./perfil-conductor.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, FormsModule, ConductorNavComponent]
})
export class PerfilConductorPage implements OnInit {
  private authService = inject(AuthService);
  private errorHandler = inject(ErrorHandlerService);
  private router = inject(Router);

  isLoading = true;
  profileData: any = null;
  statusData: any = null;
  statsData: { completedTrips: number; averageRating: number; todayEarnings: number } = {
    completedTrips: 0,
    averageRating: 5.0,
    todayEarnings: 0
  };

  // Edit modal state
  showEditModal = false;
  editField: 'name' | 'phone' = 'name';
  editFirstName = '';
  editLastName = '';
  editPhone = '';
  isSaving = false;
  uploadingDocType: string | null = null;
  selectedUploadDocType: string | null = null;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  ngOnInit() {
    this.loadDriverData();
  }

  loadDriverData() {
    this.isLoading = true;
    this.authService.getDriverProfile().subscribe({
      next: (profile) => {
        this.profileData = profile;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading driver profile:', err);
        // Fallback to local stored user
        const localUser = this.authService.getCurrentUser();
        if (localUser) {
          this.profileData = { user: localUser, profile: {} };
        }
        this.isLoading = false;
      }
    });

    this.authService.getDriverStatus().subscribe({
      next: (status) => {
        this.statusData = status;
      },
      error: (err) => {
        console.warn('Could not load driver status:', err);
      }
    });

    this.authService.getDriverStats().subscribe({
      next: (stats) => {
        if (stats) {
          this.statsData = stats;
        }
      },
      error: (err) => {
        console.warn('Could not load driver stats:', err);
      }
    });
  }

  get driverName(): string {
    const u = this.profileData?.user;
    if (u?.firstName || u?.lastName) {
      return `${u.firstName || ''} ${u.lastName || ''}`.trim();
    }
    return 'Conductor MOVEX';
  }

  get driverPhone(): string {
    return this.profileData?.user?.phone || 'No registrado';
  }

  get driverEmail(): string {
    return this.profileData?.user?.email || 'Sin correo';
  }

  get activeVehicle(): any {
    return this.profileData?.profile?.vehicles?.[0] || null;
  }

  get vehicleDescription(): string {
    const v = this.activeVehicle;
    if (!v) return 'Vehículo en verificación';
    return `${v.brand || ''} ${v.model || ''} • ${v.plate || 'S/P'}`.trim();
  }

  get vehiclePlate(): string {
    return this.activeVehicle?.plate || this.profileData?.profile?.licenseNumber || 'MOVEX';
  }

  get rating(): number {
    return this.statsData?.averageRating || 5.0;
  }

  get driverDocumentsList(): DriverDocCard[] {
    const vType =
      this.profileData?.profile?.vehicleType || this.activeVehicle?.vehicleType;
    if (vType === 'BICYCLE') {
      return [{ type: 'BICYCLE_SERIAL', label: 'Serial Bicicleta' }];
    }
    const docs: DriverDocCard[] = [
      { type: 'SOAT', label: 'SOAT' },
      { type: 'DRIVER_LICENSE', label: 'Licencia' },
      { type: 'VEHICLE_CARD', label: 'Propiedad' },
      { type: 'TECHNICAL_REVIEW', label: 'Tecnomecánica' },
    ];
    if (vType === 'TAXI') {
      docs.push({ type: 'TAXI_LICENSE', label: 'Lic. Taxista' });
    }
    return docs;
  }

  getDocumentStatus(type: string): {
    label: string;
    isApproved: boolean;
    canUpload: boolean;
    rejectionReason?: string | null;
  } {
    const docs = this.statusData?.documents;
    if (!Array.isArray(docs)) {
      return { label: 'Sin cargar', isApproved: false, canUpload: true };
    }
    const doc = docs.find((d: any) => d.type === type);
    if (!doc) {
      return { label: 'Sin cargar', isApproved: false, canUpload: true };
    }
    if (doc.status === 'APPROVED') {
      return { label: 'Vigente', isApproved: true, canUpload: false };
    }
    if (doc.status === 'REJECTED') {
      return {
        label: 'Rechazado · Subir',
        isApproved: false,
        canUpload: true,
        rejectionReason: doc.rejectionReason,
      };
    }
    return { label: 'En revisión · Actualizar', isApproved: false, canUpload: true };
  }

  onDocCardClick(docType: string, fileInput: HTMLInputElement) {
    const info = this.getDocumentStatus(docType);
    if (!info.canUpload || this.uploadingDocType) {
      return;
    }
    this.selectedUploadDocType = docType;
    fileInput.value = '';
    fileInput.click();
  }

  onDocumentFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const docType = this.selectedUploadDocType;
    if (!file || !docType) {
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      this.errorMessage =
        'Formato no permitido. Solo se aceptan imágenes (JPG, PNG, WebP) o PDF.';
      input.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      this.errorMessage = 'El documento supera el tamaño máximo de 10 MB.';
      input.value = '';
      return;
    }

    this.uploadingDocType = docType;
    this.errorMessage = null;
    this.successMessage = null;

    this.authService.uploadDriverDocument(docType, file).subscribe({
      next: () => {
        this.uploadingDocType = null;
        this.successMessage = 'Documento cargado correctamente. Quedó en revisión.';
        setTimeout(() => (this.successMessage = null), 4000);
        this.authService.getDriverStatus().subscribe({
          next: (status) => {
            this.statusData = status;
          },
        });
      },
      error: (err) => {
        this.uploadingDocType = null;
        this.errorMessage = this.errorHandler.parseError(
          err,
          'No se pudo subir el documento.'
        ).message;
      },
    });
  }

  openEdit(field: 'name' | 'phone') {
    this.editField = field;
    this.editFirstName = this.profileData?.user?.firstName || '';
    this.editLastName = this.profileData?.user?.lastName || '';
    this.editPhone = this.profileData?.user?.phone || '';
    this.successMessage = null;
    this.errorMessage = null;
    this.showEditModal = true;
  }

  closeEdit() {
    this.showEditModal = false;
  }

  saveEdit() {
    this.isSaving = true;
    this.errorMessage = null;

    const payload: any = {};
    if (this.editField === 'name') {
      if (!this.editFirstName.trim()) {
        this.errorMessage = 'El nombre no puede estar vacío';
        this.isSaving = false;
        return;
      }
      payload.firstName = this.editFirstName.trim();
      payload.lastName = this.editLastName.trim();
    } else {
      if (!this.editPhone.trim()) {
        this.errorMessage = 'El teléfono no puede estar vacío';
        this.isSaving = false;
        return;
      }
      payload.phone = this.editPhone.trim();
    }

    this.authService.updateProfile(payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        this.showEditModal = false;
        if (this.profileData?.user) {
          if (payload.firstName !== undefined) this.profileData.user.firstName = payload.firstName;
          if (payload.lastName !== undefined) this.profileData.user.lastName = payload.lastName;
          if (payload.phone !== undefined) this.profileData.user.phone = payload.phone;
        }
        this.successMessage = 'Datos actualizados correctamente';
        setTimeout(() => this.successMessage = null, 4000);
      },
      error: (err) => {
        this.isSaving = false;
        this.errorMessage = err?.error?.message || 'Error al actualizar datos';
      }
    });
  }

  onLogout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}

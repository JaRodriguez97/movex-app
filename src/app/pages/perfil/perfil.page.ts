import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { LocationService, UserAddress, SaveLocationPayload, AddressType } from '../../core/services/location.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { AuthService } from '../../core/services/auth.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { ClienteNavComponent } from '../../shared/components/cliente-nav/cliente-nav.component';
import {
  ADDRESS_TYPE_LABELS,
  AddressModalData,
  UpdateProfilePayload,
} from '../../core/models/profile.models';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule, FormsModule, AppHeaderComponent, ClienteNavComponent]
})
export class PerfilPage implements OnInit {
  private locationService = inject(LocationService);
  private geoService = inject(GeolocationService);
  private authService = inject(AuthService);
  private errorHandler = inject(ErrorHandlerService);
  private router = inject(Router);

  userData: any = null;
  isLoadingUser = true;

  // Profile edit modal state
  showEditProfileModal = false;
  editField: 'name' | 'phone' = 'name';
  editFirstName = '';
  editLastName = '';
  editPhone = '';
  isSavingProfile = false;
  profileSuccessMessage: string | null = null;
  profileErrorMessage: string | null = null;

  addresses: UserAddress[] = [];
  isLoadingAddresses = false;
  addressesError: string | null = null;

  // Address modal state
  showAddressModal = false;
  isSavingAddress = false;
  isEditMode = false;
  addressModal: AddressModalData = this.emptyModal();
  addressTypes: AddressType[] = ['HOME', 'WORK', 'FAVORITE', 'OTHER'];

  ngOnInit() {
    this.loadUserProfile();
    this.loadAddresses();
  }

  loadUserProfile() {
    this.isLoadingUser = true;
    const localUser = this.authService.getCurrentUser();
    if (localUser) {
      this.userData = localUser;
    }

    this.authService.getMe().subscribe({
      next: (user) => {
        if (user) {
          this.userData = user;
        }
        this.isLoadingUser = false;
      },
      error: () => {
        this.isLoadingUser = false;
      },
    });
  }

  get fullName(): string {
    const first = this.userData?.firstName || '';
    const last = this.userData?.lastName || '';
    const combined = `${first} ${last}`.trim();
    return combined || 'Cliente MOVEX';
  }

  get userEmail(): string {
    return this.userData?.email || 'Sin correo';
  }

  get userPhone(): string {
    return this.userData?.phone || 'Sin teléfono';
  }

  get userPhotoUrl(): string | null {
    return this.userData?.profilePhotoUrl || null;
  }

  openEditProfile(field: 'name' | 'phone') {
    this.editField = field;
    this.editFirstName = this.userData?.firstName || '';
    this.editLastName = this.userData?.lastName || '';
    this.editPhone = this.userData?.phone || '';
    this.profileErrorMessage = null;
    this.profileSuccessMessage = null;
    this.showEditProfileModal = true;
  }

  closeEditProfile() {
    this.showEditProfileModal = false;
  }

  saveProfileEdit() {
    this.profileErrorMessage = null;
    const payload: UpdateProfilePayload = {};

    if (this.editField === 'name') {
      if (!this.editFirstName.trim()) {
        this.profileErrorMessage = 'El nombre no puede estar vacío.';
        return;
      }
      payload.firstName = this.editFirstName.trim();
      payload.lastName = this.editLastName.trim();
    } else {
      if (!this.editPhone.trim()) {
        this.profileErrorMessage = 'El teléfono no puede estar vacío.';
        return;
      }
      payload.phone = this.editPhone.trim();
    }

    this.isSavingProfile = true;
    this.authService.updateProfile(payload).subscribe({
      next: (res) => {
        this.isSavingProfile = false;
        this.showEditProfileModal = false;
        if (res?.user) {
          this.userData = { ...this.userData, ...res.user };
        } else {
          this.userData = { ...this.userData, ...payload };
        }
        this.profileSuccessMessage = 'Datos actualizados correctamente.';
        setTimeout(() => (this.profileSuccessMessage = null), 4000);
      },
      error: (err) => {
        this.isSavingProfile = false;
        this.profileErrorMessage = this.errorHandler.parseError(
          err,
          'No se pudo actualizar tu perfil.'
        ).message;
      },
    });
  }

  onLogout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  loadAddresses() {
    this.isLoadingAddresses = true;
    this.addressesError = null;
    this.locationService.getFrequentLocations().subscribe({
      next: (data) => {
        this.addresses = data;
        this.isLoadingAddresses = false;
      },
      error: () => {
        this.addressesError = 'No se pudieron cargar las direcciones.';
        this.isLoadingAddresses = false;
      },
    });
  }

  getAddressIcon(type: AddressType): string {
    return ADDRESS_TYPE_LABELS[type]?.icon ?? 'location_on';
  }

  getAddressLabel(type: AddressType): string {
    return ADDRESS_TYPE_LABELS[type]?.label ?? type;
  }

  onAddLocation() {
    this.isEditMode = false;
    this.addressModal = this.emptyModal();
    this.showAddressModal = true;
  }

  onEditLocation(addr: UserAddress) {
    this.isEditMode = true;
    this.addressModal = {
      id: addr.id,
      type: addr.type as AddressType,
      alias: addr.alias ?? '',
      addressLine: addr.addressLine ?? '',
      latitude: Number(addr.latitude),
      longitude: Number(addr.longitude),
      useCurrentLocation: false,
    };
    this.showAddressModal = true;
  }

  onDeleteLocation(id: string) {
    this.locationService.deleteLocation(id).subscribe({
      next: () => {
        this.addresses = this.addresses.filter(a => a.id !== id);
      },
      error: () => {},
    });
  }

  onCancelModal() {
    this.showAddressModal = false;
  }

  async onSaveModal() {
    if (!this.addressModal.addressLine.trim()) return;
    this.isSavingAddress = true;

    let lat = this.addressModal.latitude;
    let lng = this.addressModal.longitude;

    if (this.addressModal.useCurrentLocation) {
      const state = this.geoService.currentState;
      if (state.latitude && state.longitude) {
        lat = state.latitude;
        lng = state.longitude;
      } else {
        const updated = await this.geoService.getCurrentPosition();
        lat = updated.latitude ?? undefined;
        lng = updated.longitude ?? undefined;
      }
    }

    if (!lat || !lng) {
      this.isSavingAddress = false;
      return;
    }

    const payload: SaveLocationPayload = {
      type: this.addressModal.type,
      alias: this.addressModal.alias || undefined,
      addressLine: this.addressModal.addressLine,
      latitude: lat,
      longitude: lng,
    };

    if (this.isEditMode && this.addressModal.id) {
      this.locationService.updateLocation(this.addressModal.id, payload).subscribe({
        next: (updated) => {
          this.addresses = this.addresses.map(a => a.id === updated.id ? updated : a);
          this.isSavingAddress = false;
          this.showAddressModal = false;
        },
        error: () => { this.isSavingAddress = false; },
      });
    } else {
      this.locationService.saveLocation(payload).subscribe({
        next: (created) => {
          this.addresses = [...this.addresses, created];
          this.isSavingAddress = false;
          this.showAddressModal = false;
        },
        error: () => { this.isSavingAddress = false; },
      });
    }
  }

  private emptyModal(): AddressModalData {
    return { type: 'HOME', alias: '', addressLine: '', useCurrentLocation: false };
  }
}

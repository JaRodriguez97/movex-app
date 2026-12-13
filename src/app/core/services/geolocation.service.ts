import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Geolocation, Position, PermissionStatus } from '@capacitor/geolocation';

export type PermissionState = 'prompt' | 'granted' | 'denied' | 'blocked' | 'unavailable';

export interface GeolocationState {
  status: 'idle' | 'loading' | 'success' | 'error';
  permission: PermissionState;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  timestamp: number | null;
  errorMessage: string | null;
}

const INITIAL_STATE: GeolocationState = {
  status: 'idle',
  permission: 'prompt',
  latitude: null,
  longitude: null,
  accuracy: null,
  timestamp: null,
  errorMessage: null,
};

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private stateSubject = new BehaviorSubject<GeolocationState>(INITIAL_STATE);
  public state$ = this.stateSubject.asObservable();

  get currentState(): GeolocationState {
    return this.stateSubject.value;
  }

  /**
   * Check current permission status without prompting the user.
   */
  async checkPermissions(): Promise<PermissionState> {
    try {
      const status: PermissionStatus = await Geolocation.checkPermissions();
      const perm = this.mapPermission(status.location);
      this.patchState({ permission: perm });
      return perm;
    } catch {
      this.patchState({ permission: 'unavailable' });
      return 'unavailable';
    }
  }

  /**
   * Request location permissions from the user.
   * On Android: shows system dialog. On iOS: shows system dialog.
   */
  async requestPermissions(): Promise<PermissionState> {
    try {
      const status: PermissionStatus = await Geolocation.requestPermissions();
      const perm = this.mapPermission(status.location);
      this.patchState({ permission: perm });
      return perm;
    } catch {
      this.patchState({ permission: 'denied', errorMessage: 'No se pudo solicitar permiso de ubicación' });
      return 'denied';
    }
  }

  /**
   * Initialize geolocation: check permissions → request if needed → get position.
   */
  async init(): Promise<void> {
    this.patchState({ status: 'loading', errorMessage: null });

    const currentPermission = await this.checkPermissions();

    if (currentPermission === 'prompt') {
      const newPermission = await this.requestPermissions();
      if (newPermission !== 'granted') {
        this.patchState({
          status: 'error',
          permission: newPermission,
          errorMessage: this.getPermissionErrorMessage(newPermission),
        });
        return;
      }
    } else if (currentPermission !== 'granted') {
      this.patchState({
        status: 'error',
        permission: currentPermission,
        errorMessage: this.getPermissionErrorMessage(currentPermission),
      });
      return;
    }

    await this.getCurrentPosition();
  }

  /**
   * Get the current device position.
   */
  async getCurrentPosition(): Promise<GeolocationState> {
    this.patchState({ status: 'loading', errorMessage: null });
    try {
      const position: Position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });

      const newState: Partial<GeolocationState> = {
        status: 'success',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
        errorMessage: null,
      };
      this.patchState(newState);
    } catch (err: any) {
      const msg = this.parseGeolocationError(err);
      this.patchState({ status: 'error', errorMessage: msg });
    }
    return this.stateSubject.value;
  }

  /**
   * Re-request the current position (refresh).
   */
  async refreshLocation(): Promise<void> {
    const perm = await this.checkPermissions();
    if (perm !== 'granted') {
      this.patchState({
        status: 'error',
        errorMessage: this.getPermissionErrorMessage(perm),
      });
      return;
    }
    await this.getCurrentPosition();
  }

  useMockLocation(lat: number = 1.6045, lng: number = -77.1315): void {
    this.patchState({
      status: 'success',
      permission: 'granted',
      latitude: lat,
      longitude: lng,
      accuracy: 10,
      timestamp: Date.now(),
      errorMessage: null,
    });
  }

  private patchState(partial: Partial<GeolocationState>): void {
    this.stateSubject.next({ ...this.stateSubject.value, ...partial });
  }

  private mapPermission(raw: string): PermissionState {
    if (raw === 'granted' || raw === 'denied') return raw;
    if (raw === 'prompt' || raw === 'prompt-with-rationale') return 'prompt';
    return 'unavailable';
  }

  private getPermissionErrorMessage(perm: PermissionState): string {
    switch (perm) {
      case 'denied':
        return 'Permiso de ubicación denegado. Por favor habilítalo desde la configuración de tu dispositivo.';
      case 'blocked':
        return 'El permiso de ubicación está bloqueado. Ve a Configuración > Aplicaciones > MOVEX > Permisos para habilitarlo.';
      case 'unavailable':
        return 'El GPS no está disponible en este dispositivo.';
      default:
        return 'No se pudo obtener el permiso de ubicación.';
    }
  }

  private parseGeolocationError(err: any): string {
    if (!err) return 'Error desconocido de ubicación';
    const code = err.code ?? err?.message?.toLowerCase();
    if (code === 1 || (typeof code === 'string' && code.includes('denied'))) {
      return 'Permiso de ubicación denegado.';
    }
    if (code === 2 || (typeof code === 'string' && code.includes('unavailable'))) {
      return 'GPS apagado o señal no disponible. Activa la ubicación en tu dispositivo.';
    }
    if (code === 3 || (typeof code === 'string' && code.includes('timeout'))) {
      return 'Tiempo de espera agotado. Intenta en un lugar con mejor señal.';
    }
    return err.message ?? 'Error al obtener la ubicación.';
  }
}

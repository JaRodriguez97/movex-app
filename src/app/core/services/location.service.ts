import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AddressType = 'HOME' | 'WORK' | 'FAVORITE' | 'OTHER';

export interface UserAddress {
  id: string;
  userId: string;
  type: AddressType;
  alias?: string;
  addressLine?: string;
  latitude: number;
  longitude: number;
  additionalNotes?: string;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveLocationPayload {
  type: AddressType;
  alias?: string;
  addressLine?: string;
  latitude: number;
  longitude: number;
  additionalNotes?: string;
  isDefault?: boolean;
}

export interface UpdateLocationPayload {
  type?: AddressType;
  alias?: string;
  addressLine?: string;
  latitude?: number;
  longitude?: number;
  additionalNotes?: string;
  isDefault?: boolean;
}

@Injectable({ providedIn: 'root' })
export class LocationService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/locations`;

  /** Get the stored current location for the user from the backend */
  getCurrentLocation(): Observable<{ latitude: number | null; longitude: number | null; timestamp: string | null }> {
    return this.http.get<any>(`${this.apiUrl}/current`);
  }

  /** Get all saved frequent addresses */
  getFrequentLocations(): Observable<UserAddress[]> {
    return this.http.get<UserAddress[]>(`${this.apiUrl}/frequent`);
  }

  /** Save a new address */
  saveLocation(payload: SaveLocationPayload): Observable<UserAddress> {
    return this.http.post<UserAddress>(`${this.apiUrl}/save`, payload);
  }

  /** Update an existing address */
  updateLocation(id: string, payload: UpdateLocationPayload): Observable<UserAddress> {
    return this.http.put<UserAddress>(`${this.apiUrl}/${id}`, payload);
  }

  /** Delete an address */
  deleteLocation(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`);
  }

  /** Update the driver's current position in the backend (existing endpoint) */
  updateDriverPosition(latitude: number, longitude: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/driver/position`, { latitude, longitude });
  }

  /**
   * Semantic alias: update driver position via the new dedicated endpoint.
   * Accepts optional timestamp for future WebSocket/SSE migration.
   * Architecture ready to be swapped without changing callers.
   */
  updateDriverLocationV2(latitude: number, longitude: number, timestamp?: string): Observable<any> {
    const body: any = { latitude, longitude };
    if (timestamp) body.timestamp = timestamp;
    return this.http.patch(`${environment.apiUrl}/drivers/location`, body);
  }
}

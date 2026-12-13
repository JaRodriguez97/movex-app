import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Service {
  id: string;
  customerId: string;
  driverId: string | null;
  serviceType: 'TRANSPORT' | 'DELIVERY';
  status: 'PENDING' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationAddress: string;
  destinationLat: number;
  destinationLng: number;
  referenceNotes: string;
  estimatedPrice: number;
  finalPrice: number;
  commissions?: Array<{
    commissionAmount: number;
  }>;
  acceptedAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    profilePhotoUrl?: string;
  };
  driver?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    profilePhotoUrl?: string;
    averageRating?: number | null;
    driverProfile?: {
      currentLat?: number;
      currentLng?: number;
      vehicleType?: string;
      vehicles?: Array<{
        brand: string;
        model: string;
        plate: string;
        color: string;
        vehicleType?: 'MOTORCYCLE' | 'CAR' | 'BICYCLE' | 'TRUCK' | 'TAXI';
      }>;
    };
  };
  /** Convenience field populated by /tracking endpoint */
  driverLocation?: {
    latitude: number | null;
    longitude: number | null;
    updatedAt: string | null;
  } | null;
}

export interface CreateServicePayload {
  serviceType: 'TRANSPORT' | 'DELIVERY';
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationAddress: string;
  destinationLat: number;
  destinationLng: number;
  referenceNotes?: string;
  estimatedPrice?: number;
}

@Injectable({ providedIn: 'root' })
export class ServicesService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/services`;

  createService(payload: CreateServicePayload): Observable<Service> {
    return this.http.post<Service>(this.apiUrl, payload);
  }

  getActiveService(): Observable<Service | null> {
    return this.http.get<Service | null>(`${this.apiUrl}/active`);
  }

  getAvailableServices(): Observable<Service[]> {
    return this.http.get<Service[]>(`${this.apiUrl}/available`);
  }

  getServiceById(id: string): Observable<Service> {
    return this.http.get<Service>(`${this.apiUrl}/${id}`);
  }

  acceptService(id: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/accept`, {});
  }

  updateStatus(id: string, status: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/status`, { status });
  }

  /**
   * Get tracking-focused data for a service.
   * Returns driver location, route info, and average rating.
   * Architecture is ready to swap polling for WebSocket/SSE.
   */
  getServiceTracking(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}/tracking`);
  }

  /** Semantic alias: driver starts the trip (ACCEPTED → IN_PROGRESS) */
  startService(id: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/start`, {});
  }

  /** Semantic alias: driver completes the trip (IN_PROGRESS → COMPLETED) */
  completeService(id: string, finalPrice?: number): Observable<any> {
    const body = finalPrice !== undefined ? { finalPrice } : {};
    return this.http.patch<any>(`${this.apiUrl}/${id}/complete`, body);
  }

  /** Rate a completed service */
  rateService(id: string, rating: number, comment?: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/rate`, { rating, comment });
  }

  /** Get ratings for a service */
  getServiceRatings(id: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${id}/ratings`);
  }

  getMyServices(): Observable<Service[]> {
    return this.http.get<Service[]>(this.apiUrl);
  }
}

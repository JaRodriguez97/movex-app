import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'ADMIN' | 'CLIENT' | 'DRIVER';
  status: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/auth`;

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor() {
    this.loadUserFromStorage();
  }

  private loadUserFromStorage() {
    const userJson = localStorage.getItem('movex_user');
    if (userJson) {
      try {
        this.currentUserSubject.next(JSON.parse(userJson));
      } catch {
        this.logout();
      }
    }
  }

  login(
    email: string,
    password: string,
    role: 'CLIENT' | 'DRIVER'
  ): Observable<AuthResponse> {
    const endpoint = role === 'CLIENT' ? 'client/login' : 'driver/login';
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/${endpoint}`, { email, password })
      .pipe(
        tap((response) => {
          localStorage.setItem('movex_access_token', response.accessToken);
          localStorage.setItem('movex_refresh_token', response.refreshToken);
          localStorage.setItem('movex_user', JSON.stringify(response.user));
          this.currentUserSubject.next(response.user);
        })
      );
  }

  registerClient(data: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/register`, data);
  }

  registerDriver(data: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/register/driver`, data);
  }

  getDriverStatus(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/drivers/me/status`);
  }

  uploadDriverDocument(docType: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append(docType, file, file.name);
    return this.http.post<any>(
      `${environment.apiUrl}/drivers/me/documents`,
      formData
    );
  }

  logout() {
    localStorage.removeItem('movex_access_token');
    localStorage.removeItem('movex_refresh_token');
    localStorage.removeItem('movex_user');
    this.currentUserSubject.next(null);
  }

  getToken(): string | null {
    return localStorage.getItem('movex_access_token');
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  getUserRole(): string | null {
    const user = this.getCurrentUser();
    return user ? user.role : null;
  }

  getDriverStats(): Observable<{
    completedTrips: number;
    averageRating: number;
    todayEarnings: number;
  }> {
    return this.http.get<{
      completedTrips: number;
      averageRating: number;
      todayEarnings: number;
    }>(`${environment.apiUrl}/drivers/me/stats`);
  }

  updateDriverStatus(status: 'OFFLINE' | 'AVAILABLE'): Observable<any> {
    return this.http.patch<any>(`${environment.apiUrl}/drivers/me/status`, {
      status,
    });
  }

  getDriverProfile(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/drivers/me/profile`);
  }

  getMe(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/me`);
  }

  updateProfile(data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    profilePhotoUrl?: string;
  }): Observable<any> {
    return this.http.patch<any>(`${environment.apiUrl}/users/me`, data).pipe(
      tap((res) => {
        if (res?.user) {
          const current = this.getCurrentUser();
          if (current) {
            const updated = { ...current, ...res.user };
            localStorage.setItem('movex_user', JSON.stringify(updated));
            this.currentUserSubject.next(updated);
          }
        }
      })
    );
  }
}

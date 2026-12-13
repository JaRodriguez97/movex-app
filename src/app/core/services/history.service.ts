import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Service } from './services.service';

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/history`;
  private routesUrl = `${environment.apiUrl}/routes`;

  getHistory(filters?: any): Observable<Service[]> {
    let params = new HttpParams();
    if (filters) {
      Object.keys(filters).forEach((key) => {
        if (
          filters[key] !== undefined &&
          filters[key] !== null &&
          filters[key] !== ''
        ) {
          params = params.set(key, filters[key]);
        }
      });
    }
    return this.http.get<Service[]>(this.apiUrl, { params });
  }

  getHistoryById(id: string): Observable<Service> {
    return this.http.get<Service>(`${this.apiUrl}/${id}`);
  }

  getRoutes(): Observable<any[]> {
    return this.http.get<any[]>(this.routesUrl);
  }

  getRouteById(id: string): Observable<any> {
    return this.http.get<any>(`${this.routesUrl}/${id}`);
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SupportTicket {
  id: string;
  userId: string;
  serviceId?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  subject: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  messages?: any[];
}

@Injectable({ providedIn: 'root' })
export class SupportService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/support`;

  getTickets(): Observable<SupportTicket[]> {
    return this.http.get<SupportTicket[]>(this.apiUrl);
  }

  getTicketById(id: string): Observable<SupportTicket> {
    return this.http.get<SupportTicket>(`${this.apiUrl}/${id}`);
  }

  createTicket(payload: {
    subject: string;
    description: string;
    serviceId?: string;
  }): Observable<SupportTicket> {
    return this.http.post<SupportTicket>(this.apiUrl, payload);
  }

  addMessage(id: string, message: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${id}/messages`, { message });
  }
}

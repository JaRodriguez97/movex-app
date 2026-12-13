import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface WalletInfo {
  balance: number;
  totalRecharges: number;
  lastRecharge: {
    amount: number;
    date: string;
    reference: string | null;
  } | null;
}

export interface WalletMovement {
  id: string;
  type: 'RECHARGE' | 'COMMISSION_DISCOUNT' | 'MANUAL_ADJUSTMENT';
  amount: number;
  previousBalance: number;
  newBalance: number;
  description: string;
  createdAt: string;
}

export interface RechargePaymentMethod {
  id: string;
  name: string;
  entity: string;
  accountNumber: string;
  accountType: string;
  holderName: string;
  holderDocumentType: string | null;
  holderDocumentNumber: string | null;
  instructions: string | null;
  isActive: boolean;
}

export interface DriverRecharge {
  id: string;
  amount: number;
  paymentReference: string | null;
  receiptFileUrl: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNotes: string | null;
  transferDate: string;
  createdAt: string;
  paymentMethod?: RechargePaymentMethod;
}

@Injectable({
  providedIn: 'root',
})
export class WalletService {
  private http = inject(HttpClient);
  private walletUrl = `${environment.apiUrl}/wallet`;
  private rechargesUrl = `${environment.apiUrl}/recharges`;
  private paymentMethodsUrl = `${environment.apiUrl}/payment-methods`;

  getWallet(): Observable<WalletInfo> {
    return this.http.get<WalletInfo>(this.walletUrl);
  }

  getWalletMovements(): Observable<WalletMovement[]> {
    return this.http.get<WalletMovement[]>(`${this.walletUrl}/movements`);
  }

  getPaymentMethods(): Observable<RechargePaymentMethod[]> {
    return this.http.get<RechargePaymentMethod[]>(this.paymentMethodsUrl);
  }

  createRecharge(formData: FormData): Observable<DriverRecharge> {
    return this.http.post<DriverRecharge>(this.rechargesUrl, formData);
  }

  getMyRecharges(): Observable<DriverRecharge[]> {
    return this.http.get<DriverRecharge[]>(this.rechargesUrl);
  }
}

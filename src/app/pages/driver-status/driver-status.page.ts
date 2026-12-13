import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-driver-status',
  templateUrl: './driver-status.page.html',
  styleUrls: ['./driver-status.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule]
})
export class DriverStatusPage implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  driverStatus: any = null;

  ngOnInit() {
    this.loadStatus();
  }

  loadStatus() {
    const statusJson = localStorage.getItem('movex_driver_status');
    if (statusJson) {
      this.driverStatus = JSON.parse(statusJson);
    } else {
      this.authService.getDriverStatus().subscribe({
        next: (res) => {
          this.driverStatus = res;
          localStorage.setItem('movex_driver_status', JSON.stringify(res));
        },
        error: () => {
          this.router.navigate(['/login']);
        }
      });
    }
  }

  onRefresh() {
    this.authService.getDriverStatus().subscribe({
      next: (res) => {
        this.driverStatus = res;
        localStorage.setItem('movex_driver_status', JSON.stringify(res));
        if (res.userStatus === 'ACTIVE' && res.isVerified) {
          this.router.navigate(['/dashboard-conductor']);
        }
      },
      error: (err) => {
        console.error('Error refreshing status', err);
      }
    });
  }

  onLogout() {
    this.authService.logout();
    localStorage.removeItem('movex_driver_status');
    this.router.navigate(['/login']);
  }
}

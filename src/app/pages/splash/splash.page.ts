import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule]
})
export class SplashPage implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private router = inject(Router);

  progress = 0;
  loadingStatus = 'Inicializando Sistema';
  private progressTimer: any;

  private statuses = [
    { threshold: 0, text: 'Inicializando Sistema' },
    { threshold: 18, text: 'Buscando credenciales guardadas' },
    { threshold: 38, text: 'Verificando inicio de sesión' },
    { threshold: 58, text: 'Validando perfil de usuario' },
    { threshold: 78, text: 'Sincronizando con el servidor' },
    { threshold: 95, text: 'Listo para Moverse' }
  ];

  ngOnInit() {
    this.startLoadingSimulation();
  }

  ngOnDestroy() {
    if (this.progressTimer) {
      clearTimeout(this.progressTimer);
    }
  }

  private startLoadingSimulation() {
    // Delay slightly to allow entrance transition
    setTimeout(() => {
      this.updateProgress();
    }, 600);
  }

  private updateProgress() {
    if (this.progress < 100) {
      // Increments range between 5 and 15 for organic loading feel
      const increment = Math.random() * 10 + 5;
      this.progress = Math.min(100, this.progress + increment);

      // Find the appropriate status text based on current progress
      const matchingStatus = [...this.statuses]
        .reverse()
        .find(s => this.progress >= s.threshold);

      if (matchingStatus) {
        this.loadingStatus = matchingStatus.text;
      }

      // Variable interval (between 150ms and 350ms) to feel dynamic
      const delay = Math.random() * 200 + 150;
      this.progressTimer = setTimeout(() => this.updateProgress(), delay);
    } else {
      // Small pause at 100% to let the user see the complete bar before redirecting
      setTimeout(() => {
        this.handleNavigation();
      }, 500);
    }
  }

  private handleNavigation() {
    const isVisited = localStorage.getItem('movex_visited');

    if (!isVisited) {
      // First-time visit: set flag and route to registration page
      localStorage.setItem('movex_visited', 'true');
      this.router.navigate(['/registro-cliente']);
      return;
    }

    if (this.authService.isAuthenticated()) {
      const role = this.authService.getUserRole();
      if (role === 'CLIENT') {
        this.router.navigate(['/mapa-principal']);
      } else if (role === 'DRIVER') {
        this.router.navigate(['/dashboard-conductor']);
      } else {
        // Fallback if role is undefined or not matching
        this.router.navigate(['/login']);
      }
    } else {
      // Returning user but not logged in: route to login
      this.router.navigate(['/login']);
    }
  }
}

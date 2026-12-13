import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorHandlerService, ParsedApiError } from '../../core/services/error-handler.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, ReactiveFormsModule]
})
export class LoginPage implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private errorHandler = inject(ErrorHandlerService);
  private router = inject(Router);
  private formSub?: Subscription;

  loginForm: FormGroup = this.fb.group({
    identity: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  errorMessage: string | null = null;
  isServerError = false;
  isLoading = false;
  showPassword = false;

  ngOnInit() {
    this.formSub = this.loginForm.valueChanges.subscribe(() => {
      if (this.errorMessage) {
        this.errorMessage = null;
        this.isServerError = false;
      }
    });
  }

  ngOnDestroy() {
    this.formSub?.unsubscribe();
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  private getValidationErrorMessage(): string {
    const identityCtrl = this.loginForm.get('identity');
    const passwordCtrl = this.loginForm.get('password');

    if (identityCtrl?.hasError('required')) {
      return 'Ingresa tu correo electrónico para continuar.';
    }
    if (identityCtrl?.hasError('email')) {
      return 'El formato del correo electrónico no es válido.';
    }
    if (passwordCtrl?.hasError('required')) {
      return 'Ingresa tu contraseña para continuar.';
    }
    if (passwordCtrl?.hasError('minlength')) {
      return 'La contraseña debe tener al menos 6 caracteres.';
    }
    return 'Por favor completa correctamente tu correo y contraseña.';
  }

  private formatLoginError(err: any): ParsedApiError {
    const parsed = this.errorHandler.parseError(
      err,
      'No se pudo iniciar sesión. Verifica tu correo y contraseña.'
    );
    if (parsed.isServerError) {
      return parsed;
    }

    const msg = parsed.message.toLowerCase();
    if (msg.includes('credenciales inválidas') || msg.includes('credenciales invalidas')) {
      return {
        message: 'Correo o contraseña incorrectos. Verifica tus datos e intenta nuevamente.',
        isServerError: false,
      };
    }
    if (msg.includes('blocked') || msg.includes('bloquead')) {
      return {
        message: 'Tu cuenta está bloqueada. Contacta a soporte para más información.',
        isServerError: false,
      };
    }
    if (msg.includes('suspended') || msg.includes('suspendid')) {
      return {
        message: 'Tu cuenta está suspendida temporalmente. Contacta a soporte.',
        isServerError: false,
      };
    }
    if (msg.includes('permiso')) {
      return {
        message: 'Esta cuenta no tiene permisos para acceder a esta aplicación.',
        isServerError: false,
      };
    }

    return parsed;
  }

  private isRoleMismatchError(err: any): boolean {
    const msg = (err?.error?.message || '').toLowerCase();
    return err?.status === 403 || msg.includes('permiso');
  }

  private setApiError(err: any) {
    this.isLoading = false;
    const formatted = this.formatLoginError(err);
    this.errorMessage = formatted.message;
    this.isServerError = formatted.isServerError;
  }

  onLogin() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.isServerError = false;
      this.errorMessage = this.getValidationErrorMessage();
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.isServerError = false;

    const email = (this.loginForm.value.identity || '').trim().toLowerCase();
    const password = this.loginForm.value.password;

    const storedRole = (localStorage.getItem('movex_last_role') as 'CLIENT' | 'DRIVER') || 'CLIENT';

    const handleSuccess = (res: any) => {
      const actualRole = res.user?.role || storedRole;
      localStorage.setItem('movex_last_role', actualRole);
      
      if (actualRole === 'CLIENT') {
        this.isLoading = false;
        this.router.navigate(['/mapa-principal']);
      } else {
        this.authService.getDriverStatus().subscribe({
          next: (status) => {
            this.isLoading = false;
            localStorage.setItem('movex_driver_status', JSON.stringify(status));
            if (status.userStatus === 'ACTIVE' && status.isVerified) {
              this.router.navigate(['/dashboard-conductor']);
            } else {
              this.router.navigate(['/driver-status']);
            }
          },
          error: () => {
            this.isLoading = false;
            this.router.navigate(['/driver-status']);
          }
        });
      }
    };

    this.authService.login(email, password, storedRole).subscribe({
      next: handleSuccess,
      error: (err) => {
        if (!this.isRoleMismatchError(err)) {
          this.setApiError(err);
          return;
        }

        const alternateRole = storedRole === 'CLIENT' ? 'DRIVER' : 'CLIENT';
        this.authService.login(email, password, alternateRole).subscribe({
          next: handleSuccess,
          error: (err2) => {
            this.setApiError(err2);
          }
        });
      }
    });
  }
}

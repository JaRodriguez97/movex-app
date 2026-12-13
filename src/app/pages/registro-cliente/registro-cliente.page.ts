import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { AuthService } from '../../core/services/auth.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';

function nonBlankValidator(control: AbstractControl): ValidationErrors | null {
  const val = typeof control.value === 'string' ? control.value.trim() : '';
  return val.length >= 2 ? null : { required: true };
}

@Component({
  selector: 'app-registro-cliente',
  templateUrl: './registro-cliente.page.html',
  styleUrls: ['./registro-cliente.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, ReactiveFormsModule],
})
export class RegistroClientePage {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private errorHandler = inject(ErrorHandlerService);
  private router = inject(Router);

  registerForm: FormGroup = this.fb.group({
    fullName: ['', [Validators.required, nonBlankValidator]],
    phone: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  errorMessage: string | null = null;
  isServerError = false;
  successMessage: string | null = null;
  isLoading = false;
  showPassword = false;

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  onSubmit() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.errorMessage =
        'Por favor corrige los campos marcados antes de continuar.';
      this.isServerError = false;
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.isServerError = false;
    this.successMessage = null;

    const { fullName, phone, email, password } = this.registerForm.value;
    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    const formattedPhone = '+57' + phone.trim();

    this.authService
      .registerClient({
        firstName,
        lastName,
        phone: formattedPhone,
        email: email.trim(),
        password,
      })
      .subscribe({
        next: () => {
          this.isLoading = false;
          this.successMessage =
            '¡Registro exitoso! Redirigiendo al inicio de sesión...';
          localStorage.setItem('movex_last_role', 'CLIENT');
          setTimeout(() => {
            this.router.navigate(['/login']);
          }, 3000);
        },
        error: (err) => {
          this.isLoading = false;
          const parsed = this.errorHandler.parseError(
            err,
            'Error al registrarse. Por favor intenta de nuevo.'
          );
          this.errorMessage = parsed.message;
          this.isServerError = parsed.isServerError;
        },
      });
  }
}

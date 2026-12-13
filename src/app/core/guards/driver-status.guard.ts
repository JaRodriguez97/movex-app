import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

export const driverStatusGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.getCurrentUser();
  if (!user || user.role !== 'DRIVER') return true;

  return authService.getDriverStatus().pipe(
    map(status => {
      if (status.userStatus === 'ACTIVE' && status.isVerified)
        return true;

      localStorage.setItem('movex_driver_status', JSON.stringify(status));
      router.navigate(['/driver-status']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/login']);
      return of(false);
    })
  );
};

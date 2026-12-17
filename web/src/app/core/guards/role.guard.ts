import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import type { UserRole } from '../models/auth.models';
import { AuthService } from '../services/auth.service';

export function roleGuard(...allowedRoles: UserRole[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.restoreSession().pipe(
      map((authenticated) => {
        if (!authenticated) {
          return router.createUrlTree(['/auth/login']);
        }
        const role = authService.userRole();
        if (role && allowedRoles.includes(role)) {
          return true;
        }
        return router.createUrlTree([authService.getDashboardRouteForRole(role)]);
      }),
    );
  };
}

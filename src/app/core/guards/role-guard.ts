import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { UserRole } from '../models/auth.model';

/**
 * Ruta privada por rol.
 * - Sin sesión válida -> /login.
 * - Sesión de otro rol -> a SU propio panel (nunca se salta de un dashboard a otro escribiendo la URL).
 */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (roles.some((role) => auth.hasRole(role))) {
      return true;
    }

    const home = auth.homeRoute();
    return router.createUrlTree([home ?? '/login']);
  };
}

/** Pantalla de login: si ya hay sesión válida, redirige al panel del rol. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const home = auth.homeRoute();
  return home ? router.createUrlTree([home]) : true;
};

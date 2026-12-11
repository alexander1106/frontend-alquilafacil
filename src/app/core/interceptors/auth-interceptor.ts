import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth';

const LOGIN_URL = `${environment.apiUrl}/auth/login`;

/**
 * - Agrega Authorization: Bearer <token> a toda petición /api/** excepto el login.
 * - 401 en cualquier petición que NO sea el login = token vencido/inválido: cierra sesión y va a /login
 *   con aviso (una sola vez aunque fallen varias peticiones a la vez).
 * - 401 del login = credenciales incorrectas: lo maneja el formulario, aquí no se redirige.
 * - 403 = autenticado pero sin permiso: NO se cierra la sesión; el componente muestra el mensaje.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const isApi = req.url.startsWith(environment.apiUrl);
  const isLogin = req.url.startsWith(LOGIN_URL);

  const token = auth.token;
  const authReq = isApi && !isLogin && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isApi && !isLogin) {
        // expireSession ignora la llamada si la sesión ya se limpió (evita redirecciones múltiples).
        auth.expireSession();
      }
      return throwError(() => error);
    })
  );
};

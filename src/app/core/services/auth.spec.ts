import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth';

const SESSION_KEY = 'af_session';

const loginResponse = (rol: 'ADMINISTRADOR' | 'SUPERADMIN') => ({
  success: true,
  status: 200,
  message: 'Login exitoso.',
  timestamp: '',
  data: { token: 'jwt', tipo: 'Bearer', usuario: 'ana', rol, expiraEnMs: 60_000, cuenta: null },
});

describe('AuthService', () => {
  let http: HttpTestingController;

  function crear(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.removeItem(SESSION_KEY));

  afterEach(() => {
    http.verify();
    localStorage.removeItem(SESSION_KEY);
  });

  it('login stores the session and exposes the role', () => {
    const auth = crear();
    expect(auth.estaLogueado()).toBeFalse();

    auth.login('ana', 'secreta').subscribe();
    const req = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.body).toEqual({ usuario: 'ana', password: 'secreta' });
    req.flush(loginResponse('ADMINISTRADOR'));

    expect(auth.estaLogueado()).toBeTrue();
    expect(auth.esAdministrador()).toBeTrue();
    expect(auth.esSuperAdmin()).toBeFalse();
    expect(auth.token).toBe('jwt');
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!).usuario).toBe('ana');
  });

  it('sends each role to its own home', () => {
    const auth = crear();

    auth.login('ana', 'x').subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(loginResponse('ADMINISTRADOR'));
    expect(auth.homeRoute()).toBe('/admin/dashboard');

    auth.logout();
    auth.login('root', 'x').subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(loginResponse('SUPERADMIN'));
    expect(auth.homeRoute()).toBe('/super-admin/dashboard');
  });

  it('signInDemo calls the demo endpoint and starts the session', () => {
    const auth = crear();
    let rol: string | undefined;

    auth.signInDemo().subscribe((r) => (rol = r));
    const req = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/auth/demo` });
    req.flush(loginResponse('ADMINISTRADOR'));

    expect(rol).toBe('ADMINISTRADOR');
    expect(auth.estaLogueado()).toBeTrue();
  });

  it('changePassword sends both passwords with PUT', () => {
    const auth = crear();

    auth.changePassword('vieja', 'nueva-1234').subscribe();

    const req = http.expectOne({ method: 'PUT', url: `${environment.apiUrl}/auth/password` });
    expect(req.request.body).toEqual({ passwordActual: 'vieja', passwordNueva: 'nueva-1234' });
    req.flush({ success: true, status: 200, message: 'ok', data: null, timestamp: '' });
  });

  it('logout clears the session and the stored token', () => {
    const auth = crear();
    auth.login('ana', 'x').subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(loginResponse('ADMINISTRADOR'));

    auth.logout();

    expect(auth.estaLogueado()).toBeFalse();
    expect(auth.token).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('ignores an expired stored session', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'viejo', usuario: 'ana', rol: 'ADMINISTRADOR', expiresAt: Date.now() - 1000 }));

    const auth = crear();

    expect(auth.estaLogueado()).toBeFalse();
    expect(auth.token).toBeNull();
    expect(auth.notice()).toContain('venció');
  });

  it('restores a valid stored session on startup', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'vigente', usuario: 'ana', rol: 'SUPERADMIN', expiresAt: Date.now() + 60_000 }));

    const auth = crear();

    expect(auth.estaLogueado()).toBeTrue();
    expect(auth.hasRole('SUPERADMIN')).toBeTrue();
    expect(auth.hasRole('ADMINISTRADOR')).toBeFalse();
  });

  it('expireSession logs out and leaves a notice, once', () => {
    const auth = crear();
    const router = TestBed.inject(Router);
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    auth.login('ana', 'x').subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(loginResponse('ADMINISTRADOR'));

    auth.expireSession();
    auth.expireSession();

    expect(auth.estaLogueado()).toBeFalse();
    expect(auth.notice()).toContain('venció');
    expect(navegar).toHaveBeenCalledTimes(1);
  });

  describe('describeLoginError', () => {
    it('maps status codes to friendly messages', () => {
      const auth = crear();
      const err = (status: number, message?: string) =>
        new HttpErrorResponse({ status, error: message ? { message } : null });

      expect(auth.describeLoginError(err(401))).toBe('Usuario o contraseña incorrectos.');
      expect(auth.describeLoginError(err(403))).toBe('La cuenta se encuentra inactiva.');
      expect(auth.describeLoginError(err(429, 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.'))).toBe(
        'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.'
      );
      expect(auth.describeLoginError(err(0))).toContain('No se pudo conectar');
      expect(auth.describeLoginError(err(500))).toContain('No se pudo conectar');
    });
  });
});

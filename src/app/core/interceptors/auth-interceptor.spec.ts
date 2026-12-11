import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth';
import { authInterceptor } from './auth-interceptor';

const SESSION_KEY = 'af_session';

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;

  function preparar(conSesion: boolean): void {
    if (conSesion) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'abc123', usuario: 'ana', rol: 'ADMINISTRADOR', expiresAt: Date.now() + 60_000 }));
    }

    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });

    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
  }

  beforeEach(() => localStorage.removeItem(SESSION_KEY));

  afterEach(() => {
    http.verify();
    localStorage.removeItem(SESSION_KEY);
  });

  it('adds the bearer token to API calls', () => {
    preparar(true);

    client.get(`${environment.apiUrl}/pagos`).subscribe();

    expect(http.expectOne(`${environment.apiUrl}/pagos`).request.headers.get('Authorization')).toBe('Bearer abc123');
  });

  it('does not add the token to the login call', () => {
    preparar(true);

    client.post(`${environment.apiUrl}/auth/login`, {}).subscribe();

    expect(http.expectOne(`${environment.apiUrl}/auth/login`).request.headers.has('Authorization')).toBeFalse();
  });

  it('does not leak the token to other hosts', () => {
    preparar(true);

    client.get('https://otro-sitio.example.com/datos').subscribe();

    expect(http.expectOne('https://otro-sitio.example.com/datos').request.headers.has('Authorization')).toBeFalse();
  });

  it('sends no header when there is no session', () => {
    preparar(false);

    client.get(`${environment.apiUrl}/pagos`).subscribe();

    expect(http.expectOne(`${environment.apiUrl}/pagos`).request.headers.has('Authorization')).toBeFalse();
  });

  it('closes the session on a 401 from the API', () => {
    preparar(true);

    client.get(`${environment.apiUrl}/pagos`).subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/pagos`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.estaLogueado()).toBeFalse();
  });

  it('keeps the session on a 403 (logged in, just not allowed)', () => {
    preparar(true);

    client.get(`${environment.apiUrl}/pagos-plataforma`).subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/pagos-plataforma`).flush({}, { status: 403, statusText: 'Forbidden' });

    expect(auth.estaLogueado()).toBeTrue();
  });

  it('does not treat a wrong-password 401 on login as an expired session', () => {
    preparar(true);

    client.post(`${environment.apiUrl}/auth/login`, {}).subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.estaLogueado()).toBeTrue();
  });
});

import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, Cuenta, LoginData, LoginRequest, Session, UserRole } from '../models/auth.model';

const SESSION_KEY = 'af_session';

export const SESSION_EXPIRED_MESSAGE = 'Tu sesión venció, inicia sesión nuevamente.';
const CONNECTION_ERROR_MESSAGE = 'No se pudo conectar con el servidor, intenta nuevamente.';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Aviso a mostrar en la pantalla de login (ej. sesión vencida). */
  readonly notice = signal<string | null>(null);

  readonly session = signal<Session | null>(this.readSession());

  /** Cuenta con los límites del plan (propiedades, cuartos). Se refresca con GET /api/auth/me. */
  readonly cuenta = signal<Cuenta | null>(null);

  // ---------- Estado global de sesión ----------
  readonly estaLogueado = computed(() => {
    const s = this.session();
    return !!s && s.expiresAt > Date.now();
  });
  readonly usuario = computed(() => this.session()?.usuario ?? null);
  readonly rol = computed(() => this.session()?.rol ?? null);
  readonly esSuperAdmin = computed(() => this.estaLogueado() && this.rol() === 'SUPERADMIN');
  readonly esAdministrador = computed(() => this.estaLogueado() && this.rol() === 'ADMINISTRADOR');

  constructor(private readonly http: HttpClient, private readonly router: Router) {}

  /** Login único para todos los roles: el backend decide el rol, el usuario no lo elige. */
  login(usuario: string, password: string): Observable<ApiResponse<LoginData>> {
    const body: LoginRequest = { usuario, password };
    return this.http.post<ApiResponse<LoginData>>(`${environment.apiUrl}/auth/login`, body).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.persistSession(res.data);
          this.cuenta.set(res.data.cuenta ?? null);
        }
      })
    );
  }

  /** Cambia la contraseña de la cuenta (PUT /api/auth/password). Los errores de validación son 400. */
  changePassword(passwordActual: string, passwordNueva: string): Observable<ApiResponse<void>> {
    return this.http.put<ApiResponse<void>>(`${environment.apiUrl}/auth/password`, { passwordActual, passwordNueva });
  }

  /** Entra a una cuenta demo sin pedir credenciales (la de superadmin es de solo lectura). */
  signInDemo(tipo: 'propietario' | 'superadmin' = 'propietario'): Observable<UserRole> {
    const ruta = tipo === 'superadmin' ? '/auth/demo/superadmin' : '/auth/demo';
    return this.http.post<ApiResponse<LoginData>>(`${environment.apiUrl}${ruta}`, {}).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.persistSession(res.data);
          this.cuenta.set(res.data.cuenta ?? null);
          this.notice.set(null);
        }
      }),
      map((res) => res.data.rol)
    );
  }

  /** Aplica trim al usuario (NO a la contraseña) y devuelve el rol recibido. */
  signIn(usuario: string, password: string): Observable<UserRole> {
    return this.login(usuario.trim(), password).pipe(
      tap(() => this.notice.set(null)),
      map((res) => res.data.rol)
    );
  }

  /** Lleva al usuario al panel de su rol; reemplaza la entrada del historial para que "atrás" no vuelva al login. */
  goHome(): void {
    this.router.navigateByUrl(this.homeRoute() ?? '/login', { replaceUrl: true });
  }

  /** Cerrar sesión: borra token, usuario y rol, y va al login sin dejar la pantalla privada en el historial. */
  signOut(): void {
    this.logout();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  /** Token vencido o inválido detectado en una petición: limpia y redirige una sola vez. */
  expireSession(): void {
    if (!this.session()) return;
    this.logout();
    this.notice.set(SESSION_EXPIRED_MESSAGE);
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    this.cuenta.set(null);
  }

  /**
   * Refresca los contadores de la cuenta (GET /api/auth/me). Se llama al cargar la app con sesión
   * válida y tras crear o eliminar propiedades. Un 401 lo maneja el interceptor; otros errores no
   * bloquean la interfaz (se conserva el último dato conocido).
   */
  refreshCuenta(): void {
    if (!this.isAuthenticated()) return;
    this.http.get<ApiResponse<Cuenta>>(`${environment.apiUrl}/auth/me`).subscribe({
      next: (res) => {
        if (res.success && res.data) this.cuenta.set(res.data);
      },
      error: () => {},
    });
  }

  /** Si la sesión guardada ya venció, la limpia (dejando el aviso) y devuelve false. */
  checkSession(): boolean {
    const s = this.session();
    if (s && s.expiresAt <= Date.now()) {
      this.logout();
      this.notice.set(SESSION_EXPIRED_MESSAGE);
      return false;
    }
    return !!s;
  }

  isAuthenticated(): boolean {
    return this.checkSession();
  }

  hasRole(role: UserRole): boolean {
    return this.isAuthenticated() && this.session()?.rol === role;
  }

  /** Dashboard propio del rol actual; cada rol solo puede estar en el suyo. */
  homeRoute(): string | null {
    if (!this.isAuthenticated()) return null;
    return this.session()?.rol === 'SUPERADMIN' ? '/super-admin/dashboard' : '/admin/dashboard';
  }

  get currentRole(): UserRole | null {
    return this.session()?.rol ?? null;
  }

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  /**
   * 401 -> credenciales incorrectas (mismo mensaje para usuario o contraseña).
   * 403 -> cuenta inactiva. 5xx o sin respuesta -> error de conexión.
   */
  describeLoginError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0 || err.status >= 500) return CONNECTION_ERROR_MESSAGE;

      const backendMessage = (err.error as { message?: string } | null)?.message;
      if (err.status === 401) return 'Usuario o contraseña incorrectos.';
      if (err.status === 403) return backendMessage || 'La cuenta se encuentra inactiva.';
      if (backendMessage) return backendMessage;
    }
    return CONNECTION_ERROR_MESSAGE;
  }

  private persistSession(data: LoginData): void {
    const session: Session = {
      token: data.token,
      usuario: data.usuario,
      rol: data.rol,
      expiresAt: Date.now() + data.expiraEnMs,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  private readSession(): Session | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session: Session = JSON.parse(raw);
      if (!session.token || !session.rol || session.expiresAt <= Date.now()) {
        localStorage.removeItem(SESSION_KEY);
        this.notice.set(SESSION_EXPIRED_MESSAGE);
        return null;
      }
      return session;
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }
}

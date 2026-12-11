import { Component, HostListener, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ToolbarSuperAdmin, SuperAdminNavId } from '../../components/toolbar-super-admin/toolbar-super-admin';
import { HeaderSuperAdmin } from '../../components/header-super-admin/header-super-admin';
import { AuthService } from '../../../core/services/auth';
import { CiudadesService } from '../../../core/services/ciudades.service';
import { SoporteService } from '../../../core/services/soporte.service';

const ROUTED_IDS: Partial<Record<SuperAdminNavId, string>> = {
  dashboard: '/super-admin/dashboard',
  clientes: '/super-admin/clientes',
  planes: '/super-admin/planes',
  ciudades: '/super-admin/ciudades',
  pagos: '/super-admin/pagos',
  soporte: '/super-admin/soporte',
  configuracion: '/super-admin/configuracion',
};

@Component({
  selector: 'app-super-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, ToolbarSuperAdmin, HeaderSuperAdmin],
  templateUrl: './super-admin-layout.html',
  styleUrl: './super-admin-layout.css',
})
export class SuperAdminLayout {
  /** Menú lateral deslizable en pantallas pequeñas. */
  menuOpen = signal(false);

  active: WritableSignal<SuperAdminNavId>;

  /** Ciudades activas registradas, mostradas en el encabezado ("SERVIDOR SAAS ACTIVO • ..."). */
  sedes = signal('');

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly ciudadesService: CiudadesService,
    readonly soporte: SoporteService,
  ) {
    this.active = signal<SuperAdminNavId>(this.resolveActiveFromUrl(this.router.url));
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen.set(false);
      this.active.set(this.resolveActiveFromUrl(this.router.url));
      this.soporte.refrescarAbiertos();
    });
    this.loadSedes();
    this.soporte.refrescarAbiertos();
  }

  get adminName(): string {
    return this.auth.cuenta()?.nombre ?? this.auth.usuario() ?? 'Super Admin';
  }

  get adminEmail(): string {
    return this.auth.cuenta()?.email ?? '';
  }

  private loadSedes(): void {
    this.ciudadesService.getAll().subscribe({
      next: (res) => {
        const nombres = (res.data ?? [])
          .filter((c) => c.activo)
          .map((c) => c.nombre.toUpperCase());
        this.sedes.set(nombres.join(' - '));
      },
      error: () => {
        // El encabezado no es crítico: si falla, simplemente no se muestran ciudades.
      },
    });
  }

  onNavigate(id: SuperAdminNavId): void {
    const route = ROUTED_IDS[id];
    if (route) {
      this.router.navigateByUrl(route);
    } else {
      this.active.set(id);
      this.closeMenu();
    }
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu();
  }

  onLogout(): void {
    this.auth.signOut();
  }

  private resolveActiveFromUrl(url: string): SuperAdminNavId {
    for (const [id, route] of Object.entries(ROUTED_IDS)) {
      if (route && url.includes(route)) {
        return id as SuperAdminNavId;
      }
    }
    return 'dashboard';
  }
}

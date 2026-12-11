import { Component, HostListener, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ToolbarAdmin, AdminNavId } from '../../components/toolbar-admin/toolbar-admin';
import { HeaderAdmin } from '../../components/header-admin/header-admin';
import { AuthService } from '../../../core/services/auth';
import { NotificacionesService } from '../../../core/services/notificaciones.service';
import { Notificacion } from '../../../core/models/notificacion.model';

const TITLES: Record<AdminNavId, string> = {
  dashboard: 'Dashboard',
  propiedades: 'Propiedades',
  habitaciones: 'Habitaciones',
  inquilinos: 'Inquilinos',
  pagos: 'Pagos',
  gastos: 'Gastos',
  mantenimiento: 'Mantenimiento',
  contratos: 'Contratos',
  reportes: 'Reportes',
  configuracion: 'Configuración',
};

const ROUTED_IDS: Partial<Record<AdminNavId, string>> = {
  dashboard: '/admin/dashboard',
  propiedades: '/admin/propiedades',
  habitaciones: '/admin/habitaciones',
  inquilinos: '/admin/inquilinos',
  pagos: '/admin/pagos',
  gastos: '/admin/gastos',
  mantenimiento: '/admin/mantenimiento',
  contratos: '/admin/contratos',
  reportes: '/admin/reportes',
  configuracion: '/admin/configuracion',
};

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, ToolbarAdmin, HeaderAdmin],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayout {
  /** Menú lateral deslizable en pantallas pequeñas. */
  menuOpen = signal(false);

  active: WritableSignal<AdminNavId>;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    readonly notificaciones: NotificacionesService
  ) {
    this.active = signal<AdminNavId>(this.resolveActiveFromUrl(this.router.url));
    this.notificaciones.refresh(true);
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen.set(false);
      this.active.set(this.resolveActiveFromUrl(this.router.url));
      this.notificaciones.refresh();
    });
  }

  get ownerName(): string {
    return this.auth.session()?.usuario ?? 'Propietario';
  }

  get ownerPlan(): string {
    return (this.auth.cuenta()?.planNombre ?? '').toUpperCase();
  }

  onNotificationSelected(n: Notificacion): void {
    this.notificaciones.marcarLeida(n.id);
    this.router.navigateByUrl(n.ruta);
  }

  onHeaderNavigate(route: string): void {
    this.router.navigateByUrl(route);
  }

  get title(): string {
    return TITLES[this.active()];
  }

  onNavigate(id: AdminNavId): void {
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

  private resolveActiveFromUrl(url: string): AdminNavId {
    for (const [id, route] of Object.entries(ROUTED_IDS)) {
      if (route && url.includes(route)) {
        return id as AdminNavId;
      }
    }
    return 'dashboard';
  }
}

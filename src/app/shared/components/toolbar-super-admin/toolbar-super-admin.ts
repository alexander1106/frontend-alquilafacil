import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type SuperAdminNavId =
  | 'dashboard'
  | 'clientes'
  | 'planes'
  | 'ciudades'
  | 'pagos'
  | 'soporte'
  | 'configuracion';

interface SuperAdminNavItem {
  id: SuperAdminNavId;
  label: string;
  icon: 'grid' | 'users' | 'layers' | 'pin' | 'wallet' | 'chat' | 'gear';
  badge?: number;
}

@Component({
  selector: 'app-toolbar-super-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toolbar-super-admin.html',
  styleUrl: './toolbar-super-admin.css',
})
export class ToolbarSuperAdmin {
  /** Sección actualmente activa, resaltada en el menú */
  @Input() active: SuperAdminNavId = 'dashboard';

  /** Contadores para los badges */
  @Input() clientesCount = 0;
  @Input() ticketsCount = 0;

  /** Datos del super admin autenticado, mostrados en el pie */
  @Input() adminName = 'Super Admin';
  @Input() adminEmail = '';

  @Output() navigate = new EventEmitter<SuperAdminNavId>();
  @Output() logout = new EventEmitter<void>();

  get navItems(): SuperAdminNavItem[] {
    return [
      { id: 'dashboard', label: 'Dashboard General', icon: 'grid' },
      { id: 'clientes', label: 'Propietarios', icon: 'users', badge: this.clientesCount },
      { id: 'planes', label: 'Planes y Suscripciones', icon: 'layers' },
      { id: 'ciudades', label: 'Ciudades', icon: 'pin' },
      { id: 'pagos', label: 'Pagos Plataforma', icon: 'wallet' },
      { id: 'soporte', label: 'Soporte / Tickets', icon: 'chat', badge: this.ticketsCount },
      { id: 'configuracion', label: 'Configuración SaaS', icon: 'gear' },
    ];
  }

  onNavClick(id: SuperAdminNavId): void {
    this.navigate.emit(id);
  }

  onLogoutClick(): void {
    this.logout.emit();
  }
}


import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type AdminNavId =
  | 'dashboard'
  | 'propiedades'
  | 'habitaciones'
  | 'inquilinos'
  | 'pagos'
  | 'gastos'
  | 'mantenimiento'
  | 'contratos'
  | 'reportes'
  | 'configuracion';

interface AdminNavItem {
  id: AdminNavId;
  label: string;
  icon:
    | 'grid'
    | 'building'
    | 'bed'
    | 'users'
    | 'wallet'
    | 'trend-down'
    | 'wrench'
    | 'file'
    | 'chart'
    | 'gear';
}

@Component({
  selector: 'app-toolbar-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toolbar-admin.html',
  styleUrl: './toolbar-admin.css',
})
export class ToolbarAdmin {
  /** Sección actualmente activa, resaltada en el menú */
  @Input() active: AdminNavId = 'dashboard';

  /** Propiedad seleccionada, mostrada en el selector superior */
  @Input() sede = 'Todas las propiedades';

  /** Datos del propietario autenticado, mostrados en el pie */
  @Input() ownerName = 'Carlos Rodríguez';
  @Input() ownerPlan = 'PLAN PREMIUM';

  @Output() navigate = new EventEmitter<AdminNavId>();
  @Output() logout = new EventEmitter<void>();

  readonly navItems: AdminNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
    { id: 'propiedades', label: 'Propiedades', icon: 'building' },
    { id: 'habitaciones', label: 'Habitaciones', icon: 'bed' },
    { id: 'inquilinos', label: 'Inquilinos', icon: 'users' },
    { id: 'pagos', label: 'Pagos', icon: 'wallet' },
    { id: 'gastos', label: 'Gastos', icon: 'trend-down' },
    { id: 'mantenimiento', label: 'Mantenimiento', icon: 'wrench' },
    { id: 'contratos', label: 'Contratos', icon: 'file' },
    { id: 'reportes', label: 'Reportes', icon: 'chart' },
    { id: 'configuracion', label: 'Configuración', icon: 'gear' },
  ];

  onNavClick(id: AdminNavId): void {
    this.navigate.emit(id);
  }

  onLogoutClick(): void {
    this.logout.emit();
  }
}

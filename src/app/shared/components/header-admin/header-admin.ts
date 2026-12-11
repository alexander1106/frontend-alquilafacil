import { Component, EventEmitter, HostListener, Input, Output, signal } from '@angular/core';
import { NOTIFICACION_TIPO_LABEL, Notificacion } from '../../../core/models/notificacion.model';
import { BusquedaGlobal } from '../busqueda-global/busqueda-global';

type Panel = 'none' | 'notificaciones' | 'perfil';

@Component({
  selector: 'app-header-admin',
  standalone: true,
  imports: [BusquedaGlobal],
  templateUrl: './header-admin.html',
  styleUrl: './header-admin.css',
})
export class HeaderAdmin {
  @Input() title = 'Dashboard';
  @Input() menuOpen = false;
  @Input() ownerName = 'Propietario';
  @Input() ownerPlan = '';
  @Input() notifications: Notificacion[] = [];
  @Input() notificationsLoading = false;

  @Output() menuToggle = new EventEmitter<void>();
  /** Se abrió el panel: conviene refrescar los avisos. */
  @Output() notificationsOpened = new EventEmitter<void>();
  @Output() notificationSelected = new EventEmitter<Notificacion>();
  @Output() markAllRead = new EventEmitter<void>();
  @Output() navigate = new EventEmitter<string>();
  @Output() logout = new EventEmitter<void>();

  readonly tipoLabel = NOTIFICACION_TIPO_LABEL;

  panel = signal<Panel>('none');

  get unread(): number {
    return this.notifications.filter((n) => !n.leida).length;
  }

  get initial(): string {
    return this.ownerName.charAt(0).toUpperCase();
  }

  get today(): string {
    const value = new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  toggle(panel: Exclude<Panel, 'none'>): void {
    const opening = this.panel() !== panel;
    this.panel.set(opening ? panel : 'none');
    if (opening && panel === 'notificaciones') this.notificationsOpened.emit();
  }

  close(): void {
    this.panel.set('none');
  }

  openNotifications(): void {
    this.panel.set('notificaciones');
    this.notificationsOpened.emit();
  }

  select(n: Notificacion): void {
    this.notificationSelected.emit(n);
    this.close();
  }

  goTo(route: string): void {
    this.navigate.emit(route);
    this.close();
  }

  signOut(): void {
    this.close();
    this.logout.emit();
  }

  /** Clic fuera de los menús: se cierran. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.panel() === 'none') return;
    if (!(event.target as HTMLElement | null)?.closest('.ah-pop-anchor')) this.close();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}

import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { MantenimientoService } from '../../../../core/services/mantenimiento.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  ESTADOS_TICKET,
  PRIORIDADES_TICKET,
  Ticket,
  TicketCreateRequest,
  TicketEstado,
  TicketPrioridad,
  TicketUpdateRequest,
  estadoTicketLabel,
  prioridadLabel,
} from '../../../../core/models/ticket.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { TicketForm } from './ticket-form/ticket-form';

type VistaFilter = 'ACTIVOS' | 'RESUELTO' | 'CANCELADO' | 'TODOS';
const ABIERTOS: TicketEstado[] = ['ABIERTO', 'EN_PROCESO'];

@Component({
  selector: 'app-admin-mantenimiento',
  standalone: true,
  imports: [FormsModule, Pagination, TicketForm],
  templateUrl: './mantenimiento.html',
  styleUrl: './mantenimiento.css',
})
export class AdminMantenimiento implements OnInit {
  readonly estados = ESTADOS_TICKET;
  readonly prioridades = PRIORIDADES_TICKET;
  readonly estadoLabel = estadoTicketLabel;
  readonly prioridadLabel = prioridadLabel;

  loading = signal(true);
  loadError = signal<string | null>(null);
  tickets = signal<Ticket[]>([]);
  propiedades = signal<Propiedad[]>([]);

  search = signal('');
  propiedadFilter = signal('todas');
  /** Por defecto se ven todos los tickets, sin filtrar por estado. */
  vistaFilter = signal<VistaFilter>('TODOS');
  prioridadFilter = signal<'todas' | TicketPrioridad>('todas');

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const vista = this.vistaFilter();
    const prioridad = this.prioridadFilter();
    return this.tickets().filter((t) => {
      const matchesText = !term || t.problema.toLowerCase().includes(term);
      const matchesProp = prop === 'todas' || String(t.propiedadId) === prop;
      const matchesVista = vista === 'TODOS' || (vista === 'ACTIVOS' ? ABIERTOS.includes(t.estado) : t.estado === vista);
      const matchesPrioridad = prioridad === 'todas' || t.prioridad === prioridad;
      return matchesText && matchesProp && matchesVista && matchesPrioridad;
    });
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    private readonly mantenimientoService: MantenimientoService,
    private readonly propiedadesService: PropiedadesService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      tickets: this.mantenimientoService.getAll(),
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.tickets.set(res.tickets.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  /** "AAAA-MM-DDTHH:mm:ss" -> "DD/MM/AAAA" (sin pasar por Date para evitar desfases de zona horaria). */
  formatDate(iso: string | null): string {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  // ---------- Menú ⋮ ----------
  menuOpenId = signal<number | null>(null);

  toggleMenu(id: number, event: Event): void {
    event.stopPropagation();
    this.menuOpenId.update((current) => (current === id ? null : id));
  }

  @HostListener('document:click')
  closeMenu(): void {
    this.menuOpenId.set(null);
  }

  // ---------- Crear / editar ----------
  formOpen = signal(false);
  editing = signal<Ticket | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<string | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(t: Ticket): void {
    this.closeMenu();
    this.editing.set(t);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  private resetFormErrors(): void {
    this.formServerError.set(null);
    this.formServerField.set(null);
  }

  saveForm(payload: TicketCreateRequest | TicketUpdateRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current
      ? this.mantenimientoService.update(current.id, payload as TicketUpdateRequest)
      : this.mantenimientoService.create(payload as TicketCreateRequest);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Ticket actualizado correctamente.' : 'Ticket creado correctamente.'));
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        const status = err instanceof HttpErrorResponse ? err.status : 0;

        if (status === 404) {
          this.closeForm();
          this.toast.error(apiErrorMessage(err));
          this.load();
          return;
        }

        const message = apiErrorMessage(err);
        this.formServerError.set(message);
        this.formServerField.set(status === 400 ? this.fieldFromMessage(message) : null);
        this.toast.error(message);
      },
    });
  }

  /** Ubica el campo al que pertenece un error del backend por las palabras del mensaje. */
  private fieldFromMessage(message: string): string | null {
    const m = message.toLowerCase();
    if (m.includes('habitaci')) return 'habitacion';
    if (m.includes('propiedad')) return 'propiedad';
    if (m.includes('problema')) return 'problema';
    return null;
  }

  // ---------- Cambio rápido de estado ----------
  updatingIds = signal<ReadonlySet<number>>(new Set());

  private setUpdating(id: number, on: boolean): void {
    this.updatingIds.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  changeEstado(t: Ticket, nuevo: TicketEstado): void {
    if (nuevo === t.estado || this.updatingIds().has(t.id)) return;
    this.closeMenu();
    this.setUpdating(t.id, true);

    const payload: TicketUpdateRequest = {
      propiedadId: null,
      habitacionId: null,
      problema: t.problema,
      prioridad: null,
      estado: nuevo,
      detalles: null,
    };

    this.mantenimientoService.update(t.id, payload).subscribe({
      next: (res) => {
        this.setUpdating(t.id, false);
        this.tickets.update((list) => list.map((x) => (x.id === t.id ? { ...x, ...res.data } : x)));
        this.toast.success(res.message || 'Estado actualizado correctamente.');
      },
      error: (err) => {
        this.setUpdating(t.id, false);
        if (err instanceof HttpErrorResponse && err.status === 404) this.load();
        if (!(err instanceof HttpErrorResponse && err.status === 401)) this.toast.error(apiErrorMessage(err));
      },
    });
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Ticket | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(t: Ticket): void {
    this.closeMenu();
    this.deleteTarget.set(t);
    this.deleteError.set(null);
  }

  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.mantenimientoService.delete(target.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Ticket eliminado correctamente.');
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.deleteTarget.set(null);
          this.toast.error(apiErrorMessage(err));
          this.load();
          return;
        }
        const message = apiErrorMessage(err);
        this.deleteError.set(message);
        this.toast.error(message);
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.deleteTarget()) this.closeDelete();
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeDelete();
  }
}

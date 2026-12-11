import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { HabitacionesService } from '../../../../core/services/habitaciones.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  ESTADOS_HABITACION,
  EstadoHabitacion,
  Habitacion,
  HabitacionRequest,
  estadoHabitacionLabel,
} from '../../../../core/models/habitacion.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { fotoUrl } from '../../../../core/utils/foto-url';
import { formatMoney } from '../../../../core/utils/format';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { HabitacionForm } from './habitacion-form/habitacion-form';

/** PUT es un reemplazo completo: siempre se envían todos los campos. */
function toRequest(h: Habitacion, overrides: Partial<HabitacionRequest> = {}): HabitacionRequest {
  return {
    propiedadId: h.propiedadId,
    numero: h.numero,
    tipo: h.tipo,
    piso: h.piso,
    precioMensual: h.precioMensual,
    garantia: h.garantia,
    estado: h.estado,
    telefonoContacto: h.telefonoContacto,
    descripcion: h.descripcion,
    fotos: [...h.fotos],
    servicios: [...h.servicios],
    ...overrides,
  };
}

@Component({
  selector: 'app-admin-habitaciones',
  standalone: true,
  imports: [FormsModule, Pagination, HabitacionForm],
  templateUrl: './habitaciones.html',
  styleUrl: './habitaciones.css',
})
export class AdminHabitaciones implements OnInit {
  readonly isSuperAdmin: boolean;
  readonly estados = ESTADOS_HABITACION;
  readonly estadoLabel = estadoHabitacionLabel;
  readonly formatMoney = formatMoney;
  readonly fotoUrl = fotoUrl;

  loading = signal(true);
  loadError = signal<string | null>(null);
  habitaciones = signal<Habitacion[]>([]);
  propiedades = signal<Propiedad[]>([]);

  /** Viene prellenada cuando se llega desde la búsqueda global (?q=texto). */
  search = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '');
  propiedadFilter = signal('todas');
  estadoFilter = signal<'todos' | EstadoHabitacion>('todos');

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const estado = this.estadoFilter();
    return this.habitaciones().filter((h) => {
      const matchesText = !term || h.numero.toLowerCase().includes(term) || h.tipo.toLowerCase().includes(term);
      const matchesProp = prop === 'todas' || String(h.propiedadId) === prop;
      const matchesEstado = estado === 'todos' || h.estado === estado;
      return matchesText && matchesProp && matchesEstado;
    });
  });

  readonly pager = new Pager(() => this.filtered());

  // ---------- Límite del plan (solo ADMINISTRADOR; el SUPERADMIN no tiene límite) ----------
  readonly cuenta = computed(() => (this.isSuperAdmin ? null : this.auth.cuenta()));
  readonly limitReached = computed(() => this.cuenta()?.puedeAgregarHabitacion === false);

  /** "{actuales} de {permitidas} habitaciones" (999 = Ilimitadas). */
  readonly counterLabel = computed(() => {
    const c = this.cuenta();
    if (!c) return null;
    const actuales = c.cuartosActuales ?? 0;
    const permitidas = c.cuartosPermitidos;
    if (permitidas === null || permitidas >= 999) return `${actuales} habitaciones · Ilimitadas`;
    return `${actuales} de ${permitidas} habitaciones`;
  });

  constructor(
    private readonly auth: AuthService,
    private readonly habitacionesService: HabitacionesService,
    private readonly propiedadesService: PropiedadesService,
    private readonly toast: ToastService
  ) {
    this.isSuperAdmin = this.auth.hasRole('SUPERADMIN');
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      habitaciones: this.habitacionesService.getAll(),
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.habitaciones.set(res.habitaciones.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  visibleServicios(h: Habitacion): string[] {
    return h.servicios.slice(0, 2);
  }

  extraServicios(h: Habitacion): number {
    return Math.max(0, h.servicios.length - 2);
  }

  /** Tono del degradado cuando no hay foto de portada. */
  photoHue(h: Habitacion): number {
    return (h.id * 47) % 360;
  }

  // ---------- Acciones que aún no tienen backend ----------
  viewPublic(h: Habitacion): void {
    this.toast.info(`La vista pública de la habitación ${h.numero} estará disponible próximamente.`);
  }

  openHistory(h: Habitacion): void {
    this.toast.info(`El historial de la habitación ${h.numero} estará disponible próximamente.`);
  }

  share(h: Habitacion): void {
    const text = `Hab. ${h.numero} · ${h.propiedadNombre} · ${h.tipo} · Piso ${h.piso} · ${formatMoney(h.precioMensual)} al mes`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => this.toast.success('Datos de la habitación copiados al portapapeles.'))
      .catch(() => this.toast.error('No se pudo copiar. Inténtalo nuevamente.'));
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
  editing = signal<Habitacion | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<string | null>(null);

  openCreate(): void {
    if (this.limitReached()) return;
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(h: Habitacion): void {
    this.closeMenu();
    this.editing.set(h);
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

  saveForm(payload: HabitacionRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current
      ? this.habitacionesService.update(current.id, payload)
      : this.habitacionesService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Habitación actualizada correctamente.' : 'Habitación creada correctamente.'));
        this.load();
        if (!current) this.auth.refreshCuenta();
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
        // 409 = número repetido en la propiedad; en 400 se intenta ubicar el campo por el mensaje.
        this.formServerField.set(status === 409 ? 'numero' : status === 400 ? this.fieldFromMessage(message) : null);
        // 403 por límite del plan: se muestra el message y NO se cierra sesión (solo el 401 lo hace).
        if (status === 403) this.auth.refreshCuenta();
      },
    });
  }

  private fieldFromMessage(message: string): string | null {
    const m = message.toLowerCase();
    if (m.includes('piso')) return 'piso';
    if (m.includes('número') || m.includes('numero')) return 'numero';
    if (m.includes('propiedad')) return 'propiedad';
    if (m.includes('precio')) return 'precio';
    return null;
  }

  // ---------- Cambio rápido de estado ----------
  updatingIds = signal<ReadonlySet<number>>(new Set());

  changeEstado(h: Habitacion, nuevo: string, select: HTMLSelectElement): void {
    if (nuevo === h.estado || this.updatingIds().has(h.id)) return;
    this.setUpdating(h.id, true);

    this.habitacionesService.update(h.id, toRequest(h, { estado: nuevo as EstadoHabitacion })).subscribe({
      next: (res) => {
        this.setUpdating(h.id, false);
        this.habitaciones.update((list) => list.map((x) => (x.id === h.id ? { ...x, ...res.data } : x)));
        this.toast.success(res.message || 'Estado actualizado correctamente.');
      },
      error: (err) => {
        this.setUpdating(h.id, false);
        select.value = h.estado; // vuelve al estado anterior en pantalla
        if (err instanceof HttpErrorResponse && err.status === 404) this.load();
        if (!(err instanceof HttpErrorResponse && err.status === 401)) this.toast.error(apiErrorMessage(err));
      },
    });
  }

  private setUpdating(id: number, on: boolean): void {
    this.updatingIds.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Habitacion | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);
  deleteConflict = signal(false);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(h: Habitacion): void {
    this.closeMenu();
    this.deleteTarget.set(h);
    this.deleteError.set(null);
    this.deleteConflict.set(false);
  }

  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  confirmDelete(): void {
    const h = this.deleteTarget();
    if (!h || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.habitacionesService.delete(h.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Habitación eliminada correctamente.');
        this.load();
        this.auth.refreshCuenta();
      },
      error: (err) => {
        this.deleting.set(false);
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        if (status === 404) {
          this.deleteTarget.set(null);
          this.toast.error(apiErrorMessage(err));
          this.load();
          return;
        }
        this.deleteError.set(apiErrorMessage(err));
        // 409: la habitación está ocupada -> se ofrece cambiar el estado primero.
        this.deleteConflict.set(status === 409);
      },
    });
  }

  /** Cambia la habitación a DISPONIBLE (desde el diálogo de eliminación) para poder borrarla. */
  markAvailable(): void {
    const h = this.deleteTarget();
    if (!h || this.deleting()) return;

    this.deleting.set(true);
    this.habitacionesService.update(h.id, toRequest(h, { estado: 'DISPONIBLE' })).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.habitaciones.update((list) => list.map((x) => (x.id === h.id ? { ...x, ...res.data } : x)));
        this.deleteTarget.set(res.data);
        this.deleteConflict.set(false);
        this.deleteError.set(null);
        this.toast.success(res.message || 'Estado actualizado a Disponible.');
      },
      error: (err) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.deleteTarget()) this.closeDelete();
  }

  onDeleteOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeDelete();
  }
}

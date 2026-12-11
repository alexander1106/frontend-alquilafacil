import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { InquilinosService } from '../../../../core/services/inquilinos.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { HabitacionesService } from '../../../../core/services/habitaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import { EstadoInquilino, Inquilino, InquilinoRequest } from '../../../../core/models/inquilino.model';
import { Habitacion } from '../../../../core/models/habitacion.model';
import { Propiedad } from '../../../../core/models/propiedad.model';

type EstadoAlquiler = 'PAGADO' | 'PENDIENTE' | 'VENCIDO';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { InquilinoForm } from './inquilino-form/inquilino-form';
import { ContratoDocumento } from './contrato-documento/contrato-documento';
import { ContratosService } from '../../../../core/services/contratos.service';
import { Contrato } from '../../../../core/models/contrato.model';

type EstadoFilter = 'ACTIVO' | 'RETIRADO' | 'TODOS';

@Component({
  selector: 'app-admin-inquilinos',
  standalone: true,
  imports: [FormsModule, Pagination, InquilinoForm, ContratoDocumento],
  templateUrl: './inquilinos.html',
  styleUrl: './inquilinos.css',
})
export class AdminInquilinos implements OnInit {
  loading = signal(true);
  loadError = signal<string | null>(null);
  inquilinos = signal<Inquilino[]>([]);
  propiedades = signal<Propiedad[]>([]);
  habitaciones = signal<Habitacion[]>([]);

  /** Viene prellenada cuando se llega desde la búsqueda global (?q=texto). */
  search = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '');
  propiedadFilter = signal('todas');
  /** Por defecto solo se ven los activos; los retirados (historial) se consultan con el filtro. */
  estadoFilter = signal<EstadoFilter>('ACTIVO');

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const estado = this.estadoFilter();
    return this.inquilinos().filter((i) => {
      const matchesText = !term || i.nombre.toLowerCase().includes(term) || i.dni.includes(term);
      const matchesProp = prop === 'todas' || String(i.propiedadId) === prop;
      const matchesEstado = estado === 'TODOS' || i.estado === estado;
      return matchesText && matchesProp && matchesEstado;
    });
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    private readonly inquilinosService: InquilinosService,
    private readonly propiedadesService: PropiedadesService,
    private readonly habitacionesService: HabitacionesService,
    private readonly contratosService: ContratosService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      inquilinos: this.inquilinosService.getAll(),
      propiedades: this.propiedadesService.getAll(),
      habitaciones: this.habitacionesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.inquilinos.set(res.inquilinos.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.habitaciones.set(res.habitaciones.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  /** Tipo de la habitación del inquilino (ej. "Individual"), si se pudo encontrar en /api/habitaciones. */
  habitacionTipo(i: Inquilino): string | null {
    return this.habitaciones().find((h) => h.id === i.habitacionId)?.tipo ?? null;
  }

  // ---------- Estado de cobro del mes (SOLO visual: la API de Inquilinos no lo maneja) ----------
  /**
   * No hay endpoint de pagos por inquilino todavía. Mientras tanto, "Marcar como pagado" solo
   * cambia esto en pantalla y se pierde al recargar.
   */
  private paidOverrides = signal<ReadonlySet<number>>(new Set());

  estadoAlquiler(i: Inquilino): EstadoAlquiler {
    if (this.paidOverrides().has(i.id)) return 'PAGADO';
    const today = new Date();
    return today.getDate() > i.diaPago ? 'VENCIDO' : 'PENDIENTE';
  }

  estadoAlquilerLabel(estado: EstadoAlquiler): string {
    return estado === 'PAGADO' ? 'Pagado' : estado === 'VENCIDO' ? 'Vencido' : 'Pendiente';
  }

  markPaid(i: Inquilino): void {
    this.paidOverrides.update((set) => new Set(set).add(i.id));
    this.toast.info(`Marcado como pagado en pantalla. Esto no se guarda hasta conectar el módulo de Pagos.`);
  }

  // ---------- Presentación ----------
  initials(i: Inquilino): string {
    const parts = i.nombre.trim().split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  /** "AAAA-MM-DD" -> "DD/MM/AAAA" (sin pasar por Date para evitar desfases de zona horaria). */
  formatDate(iso: string | null): string {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  whatsappUrl(i: Inquilino): string {
    const digits = i.telefono.replace(/\D/g, '');
    const number = digits.length === 9 ? `51${digits}` : digits;
    const text = encodeURIComponent(`Hola ${i.nombre}, te escribo por tu alquiler en ${i.propiedadNombre}, habitación ${i.habitacionNumero}.`);
    return `https://wa.me/${number}?text=${text}`;
  }

  telUrl(i: Inquilino): string {
    return `tel:${i.telefono.replace(/[^\d+]/g, '')}`;
  }

  // ---------- Contrato ----------
  contratoView = signal<{ inquilino: Inquilino; contrato: Contrato } | null>(null);
  contratoLoadingId = signal<number | null>(null);

  propiedadDe(i: Inquilino): Propiedad | null {
    return this.propiedades().find((p) => p.id === i.propiedadId) ?? null;
  }

  habitacionDe(i: Inquilino): Habitacion | null {
    return this.habitaciones().find((h) => h.id === i.habitacionId) ?? null;
  }

  /** Abre el contrato vigente; si ya no hay uno, el más reciente (p. ej. al ver el historial de un retirado). */
  openContrato(i: Inquilino): void {
    if (this.contratoLoadingId() !== null) return;

    if (i.contratoActivo) {
      this.contratoView.set({ inquilino: i, contrato: i.contratoActivo });
      return;
    }

    this.contratoLoadingId.set(i.id);
    this.contratosService.getAll({ inquilinoId: i.id }).subscribe({
      next: (res) => {
        this.contratoLoadingId.set(null);
        const lista = res.data ?? [];
        const contrato =
          lista.find((c) => c.estado === 'ACTIVO') ??
          [...lista].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio))[0];
        if (contrato) this.contratoView.set({ inquilino: i, contrato });
        else this.toast.info(`${i.nombre} no tiene un contrato registrado.`);
      },
      error: (err) => {
        this.contratoLoadingId.set(null);
        this.toast.error(apiErrorMessage(err));
      },
    });
  }

  closeContrato(): void {
    this.contratoView.set(null);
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
  editing = signal<Inquilino | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<string | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(i: Inquilino): void {
    this.closeMenu();
    this.editing.set(i);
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

  saveForm(payload: InquilinoRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current
      ? this.inquilinosService.update(current.id, payload)
      : this.inquilinosService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        // contratoActivo viene en la misma respuesta: no hace falta otra llamada para informar el contrato creado.
        const contrato = current ? null : res.data?.contratoActivo;
        const base = res.message || (current ? 'Inquilino actualizado correctamente.' : 'Inquilino registrado correctamente.');
        this.toast.success(contrato ? `${base} Contrato generado, vigente hasta el ${this.formatDate(contrato.fechaFin)}.` : base);
        // La habitación cambió de estado: su listado se recarga al abrir el formulario y al entrar a Habitaciones.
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
        this.formServerField.set(status === 409 || status === 400 ? this.fieldFromMessage(message, status, !!payload.contrato) : null);
        this.toast.error(message);
      },
    });
  }

  /** Ubica el campo al que pertenece un error del backend por las palabras del mensaje. */
  private fieldFromMessage(message: string, status: number, conContrato: boolean): string | null {
    const m = message.toLowerCase();
    if (m.includes('dni') || m.includes('carné') || m.includes('carne de ext')) return 'dni';
    // Un 400 del contrato cancela todo; su mensaje se muestra en la sección de contrato, no en un campo del inquilino.
    if (conContrato && status === 400) {
      const delContrato = ['contrato', 'plazo', 'renta', 'término', 'termino', 'depósito', 'deposito', 'cláusula', 'clausula', 'inicio', 'condiciones'];
      if (delContrato.some((k) => m.includes(k))) return 'contrato';
    }
    if (m.includes('habitaci')) return 'habitacion';
    if (m.includes('tel')) return 'telefono';
    if (m.includes('correo') || m.includes('email')) return 'email';
    if (m.includes('pago') || m.includes('día') || m.includes('dia ')) return 'dia';
    if (m.includes('fecha')) return 'fecha';
    if (m.includes('propiedad')) return 'propiedad';
    return null;
  }

  // ---------- Retirar ----------
  retireTarget = signal<Inquilino | null>(null);
  retireDate = signal('');
  retiring = signal(false);
  retireError = signal<string | null>(null);

  @ViewChild('cancelRetireBtn') set cancelRetireBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askRetire(i: Inquilino): void {
    this.closeMenu();
    this.retireTarget.set(i);
    this.retireDate.set('');
    this.retireError.set(null);
  }

  closeRetire(): void {
    if (this.retiring()) return;
    this.retireTarget.set(null);
  }

  confirmRetire(): void {
    const target = this.retireTarget();
    if (!target || this.retiring()) return;

    this.retiring.set(true);
    this.retireError.set(null);

    this.inquilinosService.retirar(target.id, this.retireDate() || null).subscribe({
      next: (res) => {
        this.retiring.set(false);
        this.retireTarget.set(null);
        this.toast.success(res.message || 'Inquilino retirado correctamente.');
        this.load();
      },
      error: (err) => {
        this.retiring.set(false);
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        if (status === 409 || status === 404) {
          // Ya estaba retirado (o ya no existe): se avisa y se refresca la lista.
          this.retireTarget.set(null);
          this.toast.error(apiErrorMessage(err));
          this.load();
          return;
        }
        const message = apiErrorMessage(err);
        this.retireError.set(message);
        this.toast.error(message);
      },
    });
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Inquilino | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(i: Inquilino): void {
    this.closeMenu();
    this.deleteTarget.set(i);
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

    this.inquilinosService.delete(target.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Inquilino eliminado correctamente.');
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
    if (this.retireTarget()) this.closeRetire();
    else if (this.deleteTarget()) this.closeDelete();
  }

  onOverlayClick(event: MouseEvent, kind: 'retire' | 'delete'): void {
    if (event.target !== event.currentTarget) return;
    if (kind === 'retire') this.closeRetire();
    else this.closeDelete();
  }

  statusLabel(estado: EstadoInquilino): string {
    return estado === 'ACTIVO' ? 'Activo' : 'Retirado';
  }
}

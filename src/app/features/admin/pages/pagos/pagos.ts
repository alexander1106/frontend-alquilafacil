import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { PagosService } from '../../../../core/services/pagos.service';
import { InquilinosService } from '../../../../core/services/inquilinos.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Pago, PagoRequest, metodoLabel, periodoLabel } from '../../../../core/models/pago.model';
import { Inquilino } from '../../../../core/models/inquilino.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate, formatMoney } from '../../../../core/utils/format';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { PagoForm } from './pago-form/pago-form';

type EstadoVista = 'TODOS' | 'PENDIENTE' | 'VENCIDO' | 'PAGADO';

/** Hoy como "AAAA-MM-DD" en hora local. */
function hoyIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

@Component({
  selector: 'app-admin-pagos',
  standalone: true,
  imports: [FormsModule, Pagination, PagoForm],
  templateUrl: './pagos.html',
  styleUrl: './pagos.css',
})
export class AdminPagos implements OnInit {
  readonly periodoLabel = periodoLabel;
  readonly metodoLabel = metodoLabel;
  readonly formatDate = formatDate;
  readonly formatMoney = formatMoney;

  loading = signal(true);
  loadError = signal<string | null>(null);
  pagos = signal<Pago[]>([]);
  propiedades = signal<Propiedad[]>([]);
  inquilinos = signal<Inquilino[]>([]);

  search = signal('');
  propiedadFilter = signal('todas');
  estadoFilter = signal<EstadoVista>('TODOS');
  mesFilter = signal('todos');

  /** Meses con pagos registrados ("AAAA-MM"), del más reciente al más antiguo. */
  readonly meses = computed(() => [...new Set(this.pagos().map((p) => p.periodo.slice(0, 7)))].sort().reverse());

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const estado = this.estadoFilter();
    const mes = this.mesFilter();
    return this.pagos().filter((p) => {
      const matchesText = !term || p.inquilinoNombre.toLowerCase().includes(term);
      const matchesProp = prop === 'todas' || String(p.propiedadId) === prop;
      const matchesMes = mes === 'todos' || p.periodo.startsWith(mes);
      const matchesEstado =
        estado === 'TODOS' ||
        (estado === 'PAGADO' && p.estado === 'PAGADO') ||
        (estado === 'VENCIDO' && p.vencido) ||
        (estado === 'PENDIENTE' && p.estado === 'PENDIENTE' && !p.vencido);
      return matchesText && matchesProp && matchesMes && matchesEstado;
    });
  });

  /** Totales de lo que se está viendo (respetan los filtros). */
  readonly resumen = computed(() => {
    let cobrado = 0;
    let porCobrar = 0;
    let vencido = 0;
    for (const p of this.filtered()) {
      if (p.estado === 'PAGADO') cobrado += p.monto;
      else if (p.vencido) vencido += p.monto;
      else porCobrar += p.monto;
    }
    return { cobrado, porCobrar, vencido };
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    private readonly pagosService: PagosService,
    private readonly inquilinosService: InquilinosService,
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
      pagos: this.pagosService.getAll(),
      propiedades: this.propiedadesService.getAll(),
      inquilinos: this.inquilinosService.getAll(),
    }).subscribe({
      next: (res) => {
        this.pagos.set(res.pagos.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.inquilinos.set(res.inquilinos.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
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
  editing = signal<Pago | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<string | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(p: Pago): void {
    this.closeMenu();
    this.editing.set(p);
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

  saveForm(payload: PagoRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current ? this.pagosService.update(current.id, payload) : this.pagosService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Pago actualizado correctamente.' : 'Pago registrado correctamente.'));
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
    if (m.includes('inquilino') && !m.includes('mes')) return 'inquilino';
    if (m.includes('mes')) return 'periodo';
    if (m.includes('monto')) return 'monto';
    return null;
  }

  // ---------- Cobrar / revertir con un clic ----------
  updatingIds = signal<ReadonlySet<number>>(new Set());

  private setUpdating(id: number, on: boolean): void {
    this.updatingIds.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Marca como pagado hoy en efectivo (el método se puede corregir desde Editar). */
  cobrar(p: Pago): void {
    this.changeEstado(p, {
      estado: 'PAGADO',
      fechaPago: hoyIso(),
      metodo: 'EFECTIVO',
    });
  }

  revertir(p: Pago): void {
    this.changeEstado(p, { estado: 'PENDIENTE', fechaPago: null, metodo: null });
  }

  private changeEstado(p: Pago, cambios: Pick<PagoRequest, 'estado' | 'fechaPago' | 'metodo'>): void {
    if (this.updatingIds().has(p.id)) return;
    this.closeMenu();
    this.setUpdating(p.id, true);

    const payload: PagoRequest = {
      inquilinoId: p.inquilinoId,
      periodo: p.periodo,
      monto: p.monto,
      fechaVencimiento: p.fechaVencimiento,
      notas: p.notas,
      ...cambios,
    };

    this.pagosService.update(p.id, payload).subscribe({
      next: (res) => {
        this.setUpdating(p.id, false);
        this.pagos.update((list) => list.map((x) => (x.id === p.id ? res.data : x)));
        this.toast.success(res.message || 'Pago actualizado correctamente.');
      },
      error: (err) => {
        this.setUpdating(p.id, false);
        if (err instanceof HttpErrorResponse && err.status === 404) this.load();
        if (!(err instanceof HttpErrorResponse && err.status === 401)) this.toast.error(apiErrorMessage(err));
      },
    });
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Pago | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(p: Pago): void {
    this.closeMenu();
    this.deleteTarget.set(p);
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

    this.pagosService.delete(target.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Pago eliminado correctamente.');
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

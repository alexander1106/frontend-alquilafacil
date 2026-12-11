import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { PagosPlataformaService } from '../../../../core/services/pagos-plataforma.service';
import { PropietariosService } from '../../../../core/services/propietarios.service';
import { ToastService } from '../../../../core/services/toast.service';
import { PagoPlataforma, PagoPlataformaRequest } from '../../../../core/models/pago-plataforma.model';
import { METODOS_PAGO, MetodoPago, PagoEstado, metodoLabel, periodoLabel } from '../../../../core/models/pago.model';
import { PropietarioResponse } from '../../../../core/models/propietario.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate, formatMoney } from '../../../../core/utils/format';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';

type EstadoVista = 'TODOS' | 'PAGADO' | 'PENDIENTE' | 'VENCIDO';

@Component({
  selector: 'app-super-admin-pagos',
  standalone: true,
  imports: [FormsModule, Pagination],
  templateUrl: './pagos.html',
  styleUrl: './pagos.css',
})
export class SuperAdminPagos implements OnInit {
  readonly metodos = METODOS_PAGO;
  readonly metodoLabel = metodoLabel;
  readonly periodoLabel = periodoLabel;
  readonly formatMoney = formatMoney;
  readonly formatDate = formatDate;

  loading = signal(true);
  loadError = signal<string | null>(null);
  pagos = signal<PagoPlataforma[]>([]);
  propietarios = signal<PropietarioResponse[]>([]);

  search = signal('');
  mesFilter = signal('todos');
  estadoFilter = signal<EstadoVista>('TODOS');

  /** Meses con cobros ("AAAA-MM"), del más reciente al más antiguo. */
  readonly meses = computed(() => [...new Set(this.pagos().map((p) => p.periodo.slice(0, 7)))].sort().reverse());

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const mes = this.mesFilter();
    const estado = this.estadoFilter();
    return this.pagos().filter((p) => {
      const matchesText = !term || p.propietarioNombre.toLowerCase().includes(term);
      const matchesMes = mes === 'todos' || p.periodo.startsWith(mes);
      const matchesEstado =
        estado === 'TODOS' ||
        (estado === 'PAGADO' && p.estado === 'PAGADO') ||
        (estado === 'VENCIDO' && p.vencido) ||
        (estado === 'PENDIENTE' && p.estado === 'PENDIENTE' && !p.vencido);
      return matchesText && matchesMes && matchesEstado;
    });
  });

  /** Totales de lo que se está viendo (respetan los filtros). */
  readonly stats = computed(() => {
    let recaudado = 0;
    let pendiente = 0;
    const morosos = new Set<number>();
    for (const p of this.filtered()) {
      if (p.estado === 'PAGADO') recaudado += p.monto;
      else if (p.vencido) morosos.add(p.propietarioId);
      else pendiente += p.monto;
    }
    return { recaudado, pendiente, morosos: morosos.size };
  });

  readonly pager = new Pager(() => this.filtered());

  /** Solo cuentas activas pueden recibir un cobro nuevo. */
  readonly propietariosActivos = computed(() => this.propietarios().filter((p) => p.estadoCuenta === 'activo'));

  constructor(
    private readonly pagosService: PagosPlataformaService,
    private readonly propietariosService: PropietariosService,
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
      propietarios: this.propietariosService.getAll(),
    }).subscribe({
      next: (res) => {
        this.pagos.set(res.pagos.data ?? []);
        this.propietarios.set(res.propietarios.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Modal: registrar / editar cobro ----------
  modalOpen = signal(false);
  editing = signal<PagoPlataforma | null>(null);
  saving = signal(false);
  submitted = signal(false);
  serverError = signal<string | null>(null);

  formPropietario = signal<number | null>(null);
  formMes = signal('');
  formMonto = signal<number | null>(null);
  formMetodo = signal<MetodoPago>('YAPE');
  formEstado = signal<PagoEstado>('PAGADO');
  formNota = signal('');

  readonly formErrors = computed(() => {
    if (!this.submitted()) return {} as { propietario?: string; mes?: string; monto?: string };
    const errors: { propietario?: string; mes?: string; monto?: string } = {};
    if (!this.formPropietario()) errors.propietario = 'Selecciona un propietario.';
    if (!/^\d{4}-\d{2}$/.test(this.formMes())) errors.mes = 'Elige el mes cubierto.';
    const monto = this.formMonto();
    if (monto !== null && !(monto > 0)) errors.monto = 'El monto debe ser mayor a 0.';
    return errors;
  });

  openCreate(): void {
    this.editing.set(null);
    this.formPropietario.set(this.propietariosActivos()[0]?.id ?? null);
    this.formMes.set(new Date().toISOString().slice(0, 7));
    this.formMonto.set(null);
    this.formMetodo.set('YAPE');
    this.formEstado.set('PAGADO');
    this.formNota.set('');
    this.openModal();
  }

  openEdit(p: PagoPlataforma): void {
    this.editing.set(p);
    this.formPropietario.set(p.propietarioId);
    this.formMes.set(p.periodo.slice(0, 7));
    this.formMonto.set(p.monto);
    this.formMetodo.set(p.metodo ?? 'YAPE');
    this.formEstado.set(p.estado);
    this.formNota.set(p.notas ?? '');
    this.openModal();
  }

  private openModal(): void {
    this.submitted.set(false);
    this.serverError.set(null);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    if (this.saving()) return;
    this.modalOpen.set(false);
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeModal();
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    this.serverError.set(null);
    if (Object.keys(this.formErrors()).length > 0) return;

    const pagado = this.formEstado() === 'PAGADO';
    const current = this.editing();
    const payload: PagoPlataformaRequest = {
      propietarioId: this.formPropietario()!,
      periodo: `${this.formMes()}-01`,
      monto: this.formMonto(),
      // Si se cambió el mes, el vencimiento anterior ya no corresponde: el backend calcula el nuevo.
      fechaVencimiento: current && current.periodo.slice(0, 7) === this.formMes() ? current.fechaVencimiento : null,
      estado: this.formEstado(),
      fechaPago: pagado ? current?.fechaPago ?? null : null,
      metodo: pagado ? this.formMetodo() : null,
      notas: this.formNota().trim() || null,
    };

    this.saving.set(true);
    const request = current ? this.pagosService.update(current.id, payload) : this.pagosService.create(payload);
    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(res.message || 'Cobro guardado correctamente.');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Marcar pagado / revertir con un clic ----------
  updatingIds = signal<ReadonlySet<number>>(new Set());

  marcarPagado(p: PagoPlataforma): void {
    this.cambiarEstado(p, 'PAGADO');
  }

  revertir(p: PagoPlataforma): void {
    this.cambiarEstado(p, 'PENDIENTE');
  }

  private cambiarEstado(p: PagoPlataforma, estado: PagoEstado): void {
    if (this.updatingIds().has(p.id)) return;
    this.setUpdating(p.id, true);

    const payload: PagoPlataformaRequest = {
      propietarioId: p.propietarioId,
      periodo: p.periodo,
      monto: p.monto,
      fechaVencimiento: p.fechaVencimiento,
      estado,
      fechaPago: estado === 'PAGADO' ? p.fechaPago : null,
      metodo: estado === 'PAGADO' ? p.metodo : null,
      notas: p.notas,
    };

    this.pagosService.update(p.id, payload).subscribe({
      next: (res) => {
        this.setUpdating(p.id, false);
        this.toast.success(res.message || 'Cobro actualizado correctamente.');
        // Recarga todo: cambiar un cobro también cambia el estado de pago del propietario.
        this.load();
      },
      error: (err) => {
        this.setUpdating(p.id, false);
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
  deleteTarget = signal<PagoPlataforma | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  askDelete(p: PagoPlataforma): void {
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
        this.toast.success(res.message || 'Cobro eliminado correctamente.');
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.deleteTarget.set(null);
          this.load();
        }
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }
}

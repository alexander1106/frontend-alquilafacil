import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { GastosService } from '../../../../core/services/gastos.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { ToastService } from '../../../../core/services/toast.service';
import { CATEGORIAS_GASTO, Gasto, GastoRequest, categoriaLabel } from '../../../../core/models/gasto.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate, formatMoney } from '../../../../core/utils/format';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { GastoForm } from './gasto-form/gasto-form';

@Component({
  selector: 'app-admin-gastos',
  standalone: true,
  imports: [FormsModule, Pagination, GastoForm],
  templateUrl: './gastos.html',
  styleUrl: './gastos.css',
})
export class AdminGastos implements OnInit {
  readonly categorias = CATEGORIAS_GASTO;
  readonly categoriaLabel = categoriaLabel;
  readonly formatDate = formatDate;
  readonly formatMoney = formatMoney;

  loading = signal(true);
  loadError = signal<string | null>(null);
  gastos = signal<Gasto[]>([]);
  propiedades = signal<Propiedad[]>([]);

  search = signal('');
  propiedadFilter = signal('todas');
  categoriaFilter = signal('todas');

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const cat = this.categoriaFilter();
    return this.gastos().filter((g) => {
      const matchesText = !term || g.descripcion.toLowerCase().includes(term);
      const matchesProp = prop === 'todas' || String(g.propiedadId) === prop;
      const matchesCat = cat === 'todas' || g.categoria === cat;
      return matchesText && matchesProp && matchesCat;
    });
  });

  /** Totales de lo que se está viendo (respetan los filtros). */
  readonly resumen = computed(() => {
    const lista = this.filtered();
    const total = lista.reduce((sum, g) => sum + g.monto, 0);

    const hoy = new Date();
    const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    const esteMes = lista.filter((g) => g.fecha.startsWith(mesActual)).reduce((sum, g) => sum + g.monto, 0);

    const porCategoria = new Map<string, number>();
    for (const g of lista) porCategoria.set(g.categoria, (porCategoria.get(g.categoria) ?? 0) + g.monto);
    const mayor = [...porCategoria.entries()].sort((a, b) => b[1] - a[1])[0];

    return {
      total,
      esteMes,
      mayorCategoria: mayor ? categoriaLabel(mayor[0] as Gasto['categoria']) : '—',
      mayorMonto: mayor ? mayor[1] : 0,
    };
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    private readonly gastosService: GastosService,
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
      gastos: this.gastosService.getAll(),
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.gastos.set(res.gastos.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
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
  editing = signal<Gasto | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<string | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(g: Gasto): void {
    this.closeMenu();
    this.editing.set(g);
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

  saveForm(payload: GastoRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current ? this.gastosService.update(current.id, payload) : this.gastosService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Gasto actualizado correctamente.' : 'Gasto registrado correctamente.'));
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
    if (m.includes('propiedad')) return 'propiedad';
    if (m.includes('descripci')) return 'descripcion';
    if (m.includes('monto')) return 'monto';
    if (m.includes('fecha')) return 'fecha';
    return null;
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Gasto | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(g: Gasto): void {
    this.closeMenu();
    this.deleteTarget.set(g);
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

    this.gastosService.delete(target.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Gasto eliminado correctamente.');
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

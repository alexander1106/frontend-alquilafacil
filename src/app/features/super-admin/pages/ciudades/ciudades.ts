import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../../core/services/auth';
import { CiudadesService } from '../../../../core/services/ciudades.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Ciudad, CiudadRequest } from '../../../../core/models/ciudad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { DEPARTAMENTOS_PERU, normalizeText } from '../../../../core/data/departamentos-peru';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { CiudadForm } from './ciudad-form/ciudad-form';

type StatusFilter = 'todas' | 'activas' | 'pausa';

/** PUT reemplaza todo: siempre se envían todos los campos (el departamento es obligatorio). */
function toRequest(c: Ciudad, overrides: Partial<CiudadRequest> = {}): CiudadRequest {
  return {
    nombre: c.nombre,
    departamento: c.departamento ?? '',
    notas: c.notas,
    activo: c.activo,
    destacado: c.destacado,
    ...overrides,
  };
}

@Component({
  selector: 'app-ciudades',
  standalone: true,
  imports: [FormsModule, CiudadForm, Pagination],
  templateUrl: './ciudades.html',
  styleUrl: './ciudades.css',
})
export class SuperAdminCiudades implements OnInit {
  /** Solo SUPERADMIN escribe; ADMINISTRADOR ve las ciudades en modo lectura (el backend igual responde 403). */
  readonly canWrite: boolean;

  loading = signal(true);
  loadError = signal<string | null>(null);
  ciudades = signal<Ciudad[]>([]);

  search = signal('');
  statusFilter = signal<StatusFilter>('todas');
  departamentoFilter = signal('todos');

  // ---------- Estadísticas (sobre el total, sin filtros) ----------
  readonly stats = computed(() => {
    const list = this.ciudades();
    const departamentos = new Set(list.map((c) => c.departamento?.trim()).filter((d): d is string => !!d));
    return {
      total: list.length,
      activas: list.filter((c) => c.activo).length,
      pausa: list.filter((c) => !c.activo).length,
      destacadas: list.filter((c) => c.destacado).length,
      departamentos: departamentos.size,
    };
  });

  /** Filtro: todos los departamentos del Perú (no solo los que ya tienen ciudades). */
  readonly departamentos = DEPARTAMENTOS_PERU;

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    const dep = this.departamentoFilter();

    return this.ciudades().filter((c) => {
      const matchesText =
        !term ||
        c.nombre.toLowerCase().includes(term) ||
        (c.departamento ?? '').toLowerCase().includes(term) ||
        (c.notas ?? '').toLowerCase().includes(term);
      const matchesStatus = status === 'todas' || (status === 'activas' ? c.activo : !c.activo);
      const matchesDep = dep === 'todos' || normalizeText(c.departamento) === normalizeText(dep);
      return matchesText && matchesStatus && matchesDep;
    });
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    auth: AuthService,
    private readonly ciudadesService: CiudadesService,
    private readonly toast: ToastService
  ) {
    this.canWrite = auth.hasRole('SUPERADMIN');
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.ciudadesService.getAll().subscribe({
      next: (res) => {
        this.ciudades.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  setStatus(status: StatusFilter): void {
    this.statusFilter.set(status);
    this.pager.reset();
  }

  // ---------- Crear / editar ----------
  formOpen = signal(false);
  editing = signal<Ciudad | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);
  formServerField = signal<'nombre' | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.resetFormErrors();
    this.formOpen.set(true);
  }

  openEdit(ciudad: Ciudad): void {
    this.editing.set(ciudad);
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

  saveForm(payload: CiudadRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.resetFormErrors();

    const current = this.editing();
    const request = current
      ? this.ciudadesService.update(current.id, payload)
      : this.ciudadesService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Ciudad actualizada.' : 'Ciudad creada.'));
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
        // 409: el nombre ya existe -> se marca el campo nombre.
        if (status === 409) this.formServerField.set('nombre');
        this.formServerError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Pausar / activar ----------
  togglingIds = signal<ReadonlySet<number>>(new Set());

  toggleActivo(ciudad: Ciudad): void {
    if (this.togglingIds().has(ciudad.id)) return;

    if (!ciudad.departamento?.trim()) {
      // El PUT exige departamento: en ciudades antiguas hay que completarlo primero.
      this.toast.error('Esta ciudad no tiene departamento. Complétalo para poder guardar cambios.');
      this.openEdit(ciudad);
      return;
    }

    this.setToggling(ciudad.id, true);
    this.ciudadesService.update(ciudad.id, toRequest(ciudad, { activo: !ciudad.activo })).subscribe({
      next: (res) => {
        this.setToggling(ciudad.id, false);
        this.ciudades.update((list) => list.map((c) => (c.id === ciudad.id ? { ...c, ...res.data } : c)));
        this.toast.success(res.message || 'Estado actualizado.');
      },
      error: (err) => {
        this.setToggling(ciudad.id, false);
        this.notifyError(err);
        if (err instanceof HttpErrorResponse && err.status === 404) this.load();
      },
    });
  }

  private setToggling(id: number, on: boolean): void {
    this.togglingIds.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  // ---------- Eliminar ----------
  deleteTarget = signal<Ciudad | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);
  deleteConflict = signal(false);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(ciudad: Ciudad): void {
    this.deleteTarget.set(ciudad);
    this.deleteError.set(null);
    this.deleteConflict.set(false);
  }

  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  confirmDelete(): void {
    const ciudad = this.deleteTarget();
    if (!ciudad || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.ciudadesService.delete(ciudad.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Ciudad eliminada.');
        this.load();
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
        // 409: la ciudad está en uso -> se ofrece desactivarla en su lugar.
        this.deleteConflict.set(status === 409);
      },
    });
  }

  deactivateInstead(): void {
    const ciudad = this.deleteTarget();
    if (!ciudad || this.deleting()) return;

    this.deleting.set(true);
    this.ciudadesService.update(ciudad.id, toRequest(ciudad, { activo: false })).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Ciudad desactivada.');
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
        this.deleteConflict.set(false);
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

  private notifyError(err: unknown): void {
    // El 401 lo maneja el interceptor (limpia sesión y redirige). El 403 solo se informa, sin cerrar sesión.
    if (err instanceof HttpErrorResponse && err.status === 401) return;
    this.toast.error(apiErrorMessage(err));
  }
}

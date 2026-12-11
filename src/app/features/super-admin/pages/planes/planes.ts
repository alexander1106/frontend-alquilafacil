import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../../core/services/auth';
import { PlanesService } from '../../../../core/services/planes.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Plan, PlanRequest } from '../../../../core/models/plan.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { PlanCard } from './plan-card/plan-card';
import { PlanForm } from './plan-form/plan-form';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';

type StatusFilter = 'todos' | 'activos' | 'inactivos';

const GENERIC_DELETE_ERROR =
  'No se pudo completar la operación. Si el plan está en uso, desactívalo en lugar de eliminarlo.';

/** PUT es un reemplazo completo: siempre se envían todos los campos. */
function toRequest(plan: Plan, overrides: Partial<PlanRequest> = {}): PlanRequest {
  return {
    nombre: plan.nombre,
    precioMensual: plan.precioMensual,
    propiedadesLimite: plan.propiedadesLimite,
    cuartosLimite: plan.cuartosLimite,
    descripcion: plan.descripcion,
    destacado: plan.destacado,
    beneficios: [...plan.beneficios],
    activo: plan.activo,
    ...overrides,
  };
}

@Component({
  selector: 'app-super-admin-planes',
  standalone: true,
  imports: [FormsModule, PlanCard, PlanForm, Pagination],
  templateUrl: './planes.html',
  styleUrl: './planes.css',
})
export class SuperAdminPlanes implements OnInit {
  /** Solo SUPERADMIN escribe; ADMINISTRADOR ve los planes en modo lectura (el backend igual responde 403). */
  readonly canWrite: boolean;

  loading = signal(true);
  loadError = signal<string | null>(null);
  planes = signal<Plan[]>([]);

  search = signal('');
  statusFilter = signal<StatusFilter>('todos');

  readonly visible = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    return this.planes()
      .filter((p) => {
        const matchesName = !term || p.nombre.toLowerCase().includes(term);
        const matchesStatus = status === 'todos' || (status === 'activos' ? p.activo : !p.activo);
        return matchesName && matchesStatus;
      })
      .sort((a, b) => a.precioMensual - b.precioMensual);
  });

  readonly pager = new Pager(() => this.visible());

  constructor(
    auth: AuthService,
    private readonly planesService: PlanesService,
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
    this.planesService.getAll().subscribe({
      next: (res) => {
        this.planes.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Crear / editar ----------
  formOpen = signal(false);
  editing = signal<Plan | null>(null);
  saving = signal(false);
  formServerError = signal<string | null>(null);

  openCreate(): void {
    this.editing.set(null);
    this.formServerError.set(null);
    this.formOpen.set(true);
  }

  openEdit(plan: Plan): void {
    this.editing.set(plan);
    this.formServerError.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  saveForm(payload: PlanRequest): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.formServerError.set(null);

    const current = this.editing();
    const request = current
      ? this.planesService.update(current.id, payload)
      : this.planesService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(res.message || (current ? 'Plan actualizado.' : 'Plan creado.'));
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.formServerError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Cambio rápido Activo/Inactivo ----------
  togglingIds = signal<ReadonlySet<number>>(new Set());

  toggleActivo(plan: Plan): void {
    if (this.togglingIds().has(plan.id)) return;
    this.setToggling(plan.id, true);

    this.planesService.update(plan.id, toRequest(plan, { activo: !plan.activo })).subscribe({
      next: (res) => {
        this.setToggling(plan.id, false);
        this.planes.update((list) => list.map((p) => (p.id === plan.id ? { ...p, ...res.data } : p)));
        this.toast.success(res.message || 'Estado actualizado.');
      },
      error: (err) => {
        this.setToggling(plan.id, false);
        this.notifyError(err);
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
  deleteTarget = signal<Plan | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);
  offerDeactivate = signal(false);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(plan: Plan): void {
    this.deleteTarget.set(plan);
    this.deleteError.set(null);
    this.offerDeactivate.set(false);
  }

  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  confirmDelete(): void {
    const plan = this.deleteTarget();
    if (!plan || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.planesService.delete(plan.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Plan eliminado.');
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        const body = err instanceof HttpErrorResponse ? (err.error as { message?: string } | null) : null;
        const knownStatus = err instanceof HttpErrorResponse && [0, 401, 403, 404].includes(err.status);

        if (body?.message) {
          this.deleteError.set(body.message);
        } else if (knownStatus) {
          this.deleteError.set(apiErrorMessage(err));
        } else {
          // Ej. 500 por plan asignado a propietarios: el body puede no traer el formato estándar.
          this.deleteError.set(GENERIC_DELETE_ERROR);
          this.offerDeactivate.set(plan.activo);
        }
      },
    });
  }

  deactivateInstead(): void {
    const plan = this.deleteTarget();
    if (!plan || this.deleting()) return;

    this.deleting.set(true);
    this.planesService.update(plan.id, toRequest(plan, { activo: false })).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Plan desactivado.');
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
        this.offerDeactivate.set(false);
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
    // El 401 lo maneja el interceptor (limpia sesión y redirige); no avisar dos veces.
    if (err instanceof HttpErrorResponse && err.status === 401) return;
    this.toast.error(apiErrorMessage(err));
  }
}

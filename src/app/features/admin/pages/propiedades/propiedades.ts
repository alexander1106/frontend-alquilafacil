import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { CiudadesService } from '../../../../core/services/ciudades.service';
import { PropietariosService } from '../../../../core/services/propietarios.service';
import { Propiedad, PropiedadRequest } from '../../../../core/models/propiedad.model';
import { Ciudad } from '../../../../core/models/ciudad.model';
import { PropietarioResponse } from '../../../../core/models/propietario.model';
import { ToastService } from '../../../../core/services/toast.service';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-admin-propiedades',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination],
  templateUrl: './propiedades.html',
  styleUrl: './propiedades.css',
})
export class AdminPropiedades implements OnInit {
  readonly isSuperAdmin: boolean;

  // ---------- Límites del plan (vienen de auth.cuenta, refrescada con GET /api/auth/me) ----------
  readonly cuenta = computed(() => this.auth.cuenta());

  /** Solo se bloquea cuando el backend lo indica explícitamente. */
  readonly limitReached = computed(() => this.cuenta()?.puedeAgregarPropiedad === false);

  readonly limitMessage = computed(() => {
    const c = this.cuenta();
    if (c?.puedeAgregarPropiedad !== false) return null;
    const n = c.propiedadesPermitidas;
    return `Alcanzaste el límite de ${n} ${n === 1 ? 'propiedad' : 'propiedades'} de tu plan. Contacta al administrador para ampliarlo.`;
  });

  /** "{actuales} de {permitidas} propiedades" o "Sin límite". */
  readonly counterLabel = computed(() => {
    const c = this.cuenta();
    if (!c) return null;
    if (c.propiedadesPermitidas === null) return 'Sin límite';
    return `${c.propiedadesActuales ?? 0} de ${c.propiedadesPermitidas} propiedades`;
  });

  /** 999 = ilimitados; null = no aplica (no se muestra). */
  readonly cuartosLabel = computed(() => {
    const permitidos = this.cuenta()?.cuartosPermitidos;
    if (permitidos === null || permitidos === undefined) return null;
    return permitidos >= 999 ? 'Ilimitados' : String(permitidos);
  });

  loading = signal(true);
  errorMessage = signal<string | null>(null);

  propiedades = signal<Propiedad[]>([]);
  ciudades = signal<Ciudad[]>([]);
  propietarios = signal<PropietarioResponse[]>([]);

  // ---------- Búsqueda y filtro ----------
  /** Viene prellenada cuando se llega desde la búsqueda global (?q=texto). */
  search = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '');
  cityFilter = signal('todas');

  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const city = this.cityFilter();
    return this.propiedades().filter((p) => {
      const matchesText =
        !term ||
        p.nombre.toLowerCase().includes(term) ||
        p.direccion.toLowerCase().includes(term) ||
        p.ciudad.nombre.toLowerCase().includes(term) ||
        (this.isSuperAdmin && (p.propietario?.nombre ?? '').toLowerCase().includes(term));
      const matchesCity = city === 'todas' || String(p.ciudad.id) === city;
      return matchesText && matchesCity;
    });
  });

  readonly pager = new Pager(() => this.filtered());

  // ---------- Menú ⋮ de cada tarjeta ----------
  menuOpenId = signal<number | null>(null);

  toggleMenu(id: number, event: Event): void {
    event.stopPropagation();
    this.menuOpenId.update((current) => (current === id ? null : id));
  }

  @HostListener('document:click')
  closeMenu(): void {
    this.menuOpenId.set(null);
  }

  constructor(
    private readonly auth: AuthService,
    private readonly propiedadesService: PropiedadesService,
    private readonly ciudadesService: CiudadesService,
    private readonly propietariosService: PropietariosService,
    private readonly toast: ToastService
  ) {
    this.isSuperAdmin = this.auth.hasRole('SUPERADMIN');
  }

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      propiedades: this.propiedadesService.getAll(),
      ciudades: this.ciudadesService.getAll(),
      propietarios: this.isSuperAdmin ? this.propietariosService.getAll() : of(null),
    }).subscribe({
      next: (res) => {
        this.propiedades.set(res.propiedades.data ?? []);
        this.ciudades.set(res.ciudades.data ?? []);
        if (res.propietarios) {
          this.propietarios.set(res.propietarios.data ?? []);
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(this.describeError(err));
      },
    });
  }

  // ---------- Modal: crear / editar ----------
  modalOpen = signal(false);
  editingId = signal<number | null>(null);
  saving = signal(false);
  formError = signal<string | null>(null);

  formNombre = signal('');
  formDireccion = signal('');
  formCiudadId = signal<number | null>(null);
  formPropietarioId = signal<number | null>(null);
  formPisos = signal(1);

  openCreateModal(): void {
    if (this.limitReached()) return;
    this.editingId.set(null);
    this.formNombre.set('');
    this.formDireccion.set('');
    this.formCiudadId.set(this.ciudades()[0]?.id ?? null);
    this.formPropietarioId.set(this.propietarios()[0]?.id ?? null);
    this.formPisos.set(1);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(propiedad: Propiedad): void {
    this.closeMenu();
    this.editingId.set(propiedad.id);
    this.formNombre.set(propiedad.nombre);
    this.formDireccion.set(propiedad.direccion);
    this.formCiudadId.set(propiedad.ciudad?.id ?? null);
    this.formPropietarioId.set(propiedad.propietario?.id ?? null);
    this.formPisos.set(propiedad.numeroPisos);
    this.formError.set(null);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  submitForm(): void {
    if (!this.formNombre() || !this.formDireccion() || !this.formCiudadId()) {
      this.formError.set('Completa nombre, dirección y ciudad.');
      return;
    }

    const payload: PropiedadRequest = {
      nombre: this.formNombre(),
      direccion: this.formDireccion(),
      ciudadId: this.formCiudadId()!,
      numeroPisos: this.formPisos(),
      ...(this.isSuperAdmin && this.formPropietarioId() ? { propietarioId: this.formPropietarioId()! } : {}),
    };

    this.saving.set(true);
    this.formError.set(null);

    const id = this.editingId();
    const request = id ? this.propiedadesService.update(id, payload) : this.propiedadesService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeModal();
        this.toast.success(res.message || (id ? 'Propiedad actualizada correctamente.' : 'Propiedad creada correctamente.'));
        this.loadAll();
        if (!id) this.auth.refreshCuenta();
      },
      error: (err) => {
        this.saving.set(false);
        // 403 por límite del plan: se muestra el message del backend; NO cierra sesión (solo el 401 lo hace).
        this.formError.set(this.describeError(err));
        if (err instanceof HttpErrorResponse && err.status === 403) this.auth.refreshCuenta();
      },
    });
  }

  // ---------- Eliminar (diálogo de confirmación propio) ----------
  deleteTarget = signal<Propiedad | null>(null);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  @ViewChild('cancelDeleteBtn') set cancelDeleteBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    el?.nativeElement.focus();
  }

  askDelete(propiedad: Propiedad): void {
    this.closeMenu();
    this.deleteTarget.set(propiedad);
    this.deleteError.set(null);
  }

  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  confirmDelete(): void {
    const propiedad = this.deleteTarget();
    if (!propiedad || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.propiedadesService.delete(propiedad.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.toast.success(res.message || 'Propiedad eliminada correctamente.');
        this.loadAll();
        this.auth.refreshCuenta();
      },
      error: (err) => {
        this.deleting.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          // Ya no existe (o no es tuya): se avisa y se refresca la lista.
          this.deleteTarget.set(null);
          this.toast.error(apiErrorMessage(err));
          this.loadAll();
          return;
        }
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

  private describeError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const backendMessage = (err.error as { message?: string } | null)?.message;
      if (backendMessage) return backendMessage;
      if (err.status === 403) return 'No tienes permisos para realizar esta acción.';
      if (err.status === 404) return 'La propiedad no existe o no te pertenece.';
    }
    return 'Ocurrió un error al comunicarse con el servidor.';
  }
}

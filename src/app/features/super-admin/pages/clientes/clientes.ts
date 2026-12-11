import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { PropietariosService } from '../../../../core/services/propietarios.service';
import { CiudadesService } from '../../../../core/services/ciudades.service';
import { PlanesService } from '../../../../core/services/planes.service';
import { PropietarioRequest, PropietarioResponse } from '../../../../core/models/propietario.model';
import { Ciudad } from '../../../../core/models/ciudad.model';
import { Plan, limiteTexto, planOptionLabel } from '../../../../core/models/plan.model';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-super-admin-clientes',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination],
  templateUrl: './clientes.html',
  styleUrl: './clientes.css',
})
export class SuperAdminClientes implements OnInit {
  loading = signal(true);
  errorMessage = signal<string | null>(null);

  owners = signal<PropietarioResponse[]>([]);
  ciudades = signal<Ciudad[]>([]);
  planes = signal<Plan[]>([]);

  constructor(
    private readonly propietariosService: PropietariosService,
    private readonly ciudadesService: CiudadesService,
    private readonly planesService: PlanesService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loadOwners();
    this.loadCatalogs();
  }

  loadOwners(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.propietariosService.getAll().subscribe({
      next: (res) => {
        this.owners.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(
          err instanceof HttpErrorResponse && err.status === 403
            ? 'El servidor rechazó el listado de propietarios (403). Si ya iniciaste sesión como SuperAdmin, cierra sesión e ingresa de nuevo; si persiste, revisa la seguridad de /api/propietarios en el backend.'
            : this.describeError(err)
        );
      },
    });
  }

  // Ciudades y planes se cargan por separado: si una falla, la otra lista sigue funcionando en el modal.
  ciudadesError = signal<string | null>(null);
  planesError = signal<string | null>(null);

  loadCatalogs(): void {
    this.ciudadesError.set(null);
    this.planesError.set(null);

    this.ciudadesService.getAll().subscribe({
      next: (res) => {
        this.ciudades.set(res.data ?? []);
        this.applyDefaultSelections();
      },
      error: (err) => this.ciudadesError.set(this.describeError(err)),
    });

    this.planesService.getAll().subscribe({
      next: (res) => {
        this.planes.set(res.data ?? []);
        this.applyDefaultSelections();
      },
      error: (err) => this.planesError.set(this.describeError(err)),
    });
  }

  /** Si el modal de alta ya está abierto cuando llegan las listas, preselecciona la primera opción. */
  private applyDefaultSelections(): void {
    if (!this.modalOpen() || this.editingId() !== null) return;
    if (this.formCityId() === null) this.formCityId.set(this.ciudades().find((c) => c.activo)?.id ?? this.ciudades()[0]?.id ?? null);
    if (this.formPlanId() === null) this.formPlanId.set(this.activePlanes()[0]?.id ?? null);
  }

  // ---------- Filtros ----------
  search = signal('');
  cityFilter = signal('Todas');
  planFilter = signal('Todos');
  statusFilter = signal<'Todos' | 'activo' | 'inactivo'>('Todos');

  // Al editar, se conserva el plan actual aunque esté inactivo para que el select no quede vacío.
  readonly activePlanes = computed(() => this.planes().filter((p) => p.activo || p.id === this.formPlanId()));

  // Los filtros se arman con los catálogos (no con los propietarios) para que siempre muestren todas las opciones.
  readonly cityNames = computed(() => this.ciudades().map((c) => c.nombre));
  readonly planNames = computed(() => this.planes().map((p) => p.nombre));

  readonly filteredOwners = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.owners().filter((o) => {
      const matchesTerm =
        !term ||
        o.nombre.toLowerCase().includes(term) ||
        o.telefono.includes(term) ||
        o.email.toLowerCase().includes(term);
      const matchesCity = this.cityFilter() === 'Todas' || o.ciudadNombre === this.cityFilter();
      const matchesPlan = this.planFilter() === 'Todos' || o.planNombre === this.planFilter();
      const matchesStatus = this.statusFilter() === 'Todos' || o.estadoCuenta === this.statusFilter();
      return matchesTerm && matchesCity && matchesPlan && matchesStatus;
    });
  });

  readonly pager = new Pager(() => this.filteredOwners());

  // ---------- Modal: crear / editar propietario ----------
  modalOpen = signal(false);
  editingId = signal<number | null>(null);
  saving = signal(false);
  formError = signal<string | null>(null);

  formName = signal('');
  formUsuario = signal('');
  formPhone = signal('');
  phoneTouched = signal(false);

  /** Teléfono peruano: exactamente 9 dígitos. */
  readonly phoneError = computed<string | null>(() => {
    if (!this.phoneTouched()) return null;
    const phone = this.formPhone();
    if (!phone) return 'El teléfono es obligatorio.';
    if (!/^\d{9}$/.test(phone)) return 'El teléfono debe tener exactamente 9 dígitos.';
    return null;
  });

  /** Deja solo dígitos y corta a 9 (también al pegar, ej. "987 654 321"). */
  onPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 9);
    input.value = digits;
    this.formPhone.set(digits);
  }
  formEmail = signal('');
  formPassword = signal('');
  /** Credenciales recién asignadas: se muestran una sola vez, porque el servidor ya no puede recuperarlas. */
  credenciales = signal<{ nombre: string; usuario: string; password: string; telefono: string } | null>(null);
  formCityId = signal<number | null>(null);
  formPlanId = signal<number | null>(null);

  openCreateModal(): void {
    this.editingId.set(null);
    this.formName.set('');
    this.formUsuario.set('');
    this.formPhone.set('');
    this.phoneTouched.set(false);
    this.formEmail.set('');
    this.formPassword.set(this.generatePassword());
    this.formCityId.set(this.ciudades().find((c) => c.activo)?.id ?? this.ciudades()[0]?.id ?? null);
    this.formPlanId.set(this.activePlanes()[0]?.id ?? null);
    this.formError.set(null);
    this.modalOpen.set(true);
    this.retryCatalogsIfEmpty();
  }

  private retryCatalogsIfEmpty(): void {
    if (this.ciudades().length === 0 || this.planes().length === 0) this.loadCatalogs();
  }

  /** Texto del select de plan con sus límites (ej. "Gratis (S/ 0 / mes) · 1 propiedad · 4 cuartos"). */
  readonly planOptionLabel = planOptionLabel;

  /** Los límites del propietario salen SOLO de su plan. */
  planPropiedades(owner: PropietarioResponse): string {
    return limiteTexto(this.planes().find((p) => p.id === owner.planId)?.propiedadesLimite);
  }

  planCuartos(owner: PropietarioResponse): string {
    return limiteTexto(this.planes().find((p) => p.id === owner.planId)?.cuartosLimite);
  }

  regeneratePassword(): void {
    this.formPassword.set(this.generatePassword());
  }

  openEditModal(owner: PropietarioResponse): void {
    this.editingId.set(owner.id);
    this.formName.set(owner.nombre);
    this.formUsuario.set(owner.usuario);
    this.formPhone.set((owner.telefono ?? '').replace(/\D/g, ''));
    this.phoneTouched.set(false);
    this.formEmail.set(owner.email);
    this.formPassword.set('');
    this.formCityId.set(owner.ciudadId);
    this.formPlanId.set(owner.planId);
    this.formError.set(null);
    this.modalOpen.set(true);
    this.retryCatalogsIfEmpty();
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
    const isEditing = this.editingId() !== null;

    this.phoneTouched.set(true);
    if (this.phoneError()) {
      this.formError.set(null);
      return;
    }

    if (!this.formName() || !this.formUsuario() || !this.formEmail() || !this.formCityId() || !this.formPlanId()) {
      this.formError.set('Completa nombre, usuario, email, ciudad y plan.');
      return;
    }
    if (!isEditing && !this.formPassword()) {
      this.formError.set('Asigna una contraseña inicial.');
      return;
    }

    const payload: PropietarioRequest = {
      nombre: this.formName(),
      usuario: this.formUsuario(),
      email: this.formEmail(),
      password: this.formPassword() || null,
      telefono: this.formPhone(),
      ciudadId: this.formCityId()!,
      planId: this.formPlanId()!,
    };

    this.saving.set(true);
    this.formError.set(null);

    const id = this.editingId();
    const request = id ? this.propietariosService.update(id, payload) : this.propietariosService.create(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.closeModal();
        if (payload.password) {
          this.credenciales.set({
            nombre: payload.nombre,
            usuario: payload.usuario,
            password: payload.password,
            telefono: payload.telefono,
          });
        }
        this.toast.success(res.message || (id ? 'Propietario actualizado correctamente.' : 'Propietario creado correctamente.'));
        this.loadAll();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(this.describeError(err));
      },
    });
  }

  deleteOwner(owner: PropietarioResponse): void {
    if (!confirm(`¿Eliminar la cuenta de "${owner.nombre}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    this.propietariosService.delete(owner.id).subscribe({
      next: (res) => {
        this.toast.success(res.message || 'Propietario eliminado correctamente.');
        this.loadAll();
      },
      error: (err) => this.toast.error(this.describeError(err)),
    });
  }

  copiarCredenciales(): void {
    const c = this.credenciales();
    if (!c) return;
    navigator.clipboard
      ?.writeText(`Usuario: ${c.usuario}\nContraseña: ${c.password}`)
      .then(() => this.toast.success('Credenciales copiadas al portapapeles.'))
      .catch(() => this.toast.error('No se pudo copiar. Copia los datos manualmente.'));
  }

  enviarCredenciales(): void {
    const c = this.credenciales();
    if (!c) return;
    const mensaje = encodeURIComponent(
      `Hola ${c.nombre}, tus credenciales de AlquilaFácil son:\nUsuario: ${c.usuario}\nContraseña: ${c.password}`
    );
    window.open(`https://wa.me/51${c.telefono}?text=${mensaje}`, '_blank', 'noopener');
  }

  cerrarCredenciales(): void {
    this.credenciales.set(null);
  }

  /** Abre el chat del propietario (sin credenciales: para restablecerlas se edita la cuenta). */
  sendWhatsApp(owner: PropietarioResponse): void {
    window.open(`https://wa.me/51${owner.telefono}`, '_blank', 'noopener');
  }

  statusLabel(owner: PropietarioResponse): string {
    if (owner.estadoCuenta === 'inactivo') return 'Cuenta suspendida';
    if (owner.estadoPagoPlan === 'VENCIDO') return 'Suscripción: Vencida';
    if (owner.estadoPagoPlan === 'EN_PRUEBA') return 'En periodo de prueba';
    return 'Suscripción: Al día';
  }

  /** Contraseña aleatoria de 12 caracteres (mayúscula, minúscula, número y símbolo), sin caracteres ambiguos. */
  private generatePassword(length = 12): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%*?';
    const all = upper + lower + digits + symbols;

    const randomInt = (max: number): number => {
      const buffer = new Uint32Array(1);
      // Evita el sesgo del módulo descartando valores fuera del múltiplo más grande de "max".
      const limit = Math.floor(0x100000000 / max) * max;
      do {
        crypto.getRandomValues(buffer);
      } while (buffer[0] >= limit);
      return buffer[0] % max;
    };
    const pick = (chars: string): string => chars[randomInt(chars.length)];

    const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
    while (chars.length < length) chars.push(pick(all));

    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }

  private describeError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const backendMessage = (err.error as { message?: string } | null)?.message;
      if (backendMessage) return backendMessage;
      if (err.status === 403) return 'No tienes permisos de SuperAdmin para esta acción.';
    }
    return 'Ocurrió un error al comunicarse con el servidor.';
  }
}

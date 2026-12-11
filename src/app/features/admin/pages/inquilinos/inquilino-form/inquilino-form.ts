import { AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HabitacionesService } from '../../../../../core/services/habitaciones.service';
import { Habitacion, estadoHabitacionLabel } from '../../../../../core/models/habitacion.model';
import { Inquilino, InquilinoRequest } from '../../../../../core/models/inquilino.model';
import { ContratoRequest, PLAZOS_CONTRATO, PlazoContrato } from '../../../../../core/models/contrato.model';
import { Propiedad } from '../../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../../core/utils/api-error';

const NOMBRE_MAX = 150;
const CONDICIONES_MAX = 1000;
const TELEFONO_REGEX = /^[0-9+()\s-]{6,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** DNI (8 dígitos) o Carné de Extranjería (8 a 12 alfanuméricos): un DNI válido también cumple esta regla. */
const DOCUMENTO_REGEX = /^[A-Za-z0-9]{8,12}$/;

type FieldKey =
  | 'nombre' | 'dni' | 'telefono' | 'email' | 'propiedad' | 'habitacion' | 'fecha' | 'dia'
  | 'plazo' | 'fechaInicio' | 'fechaFin' | 'renta' | 'deposito' | 'condiciones' | 'contrato';

/** Fecha local de hoy en formato AAAA-MM-DD. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** Suma meses a una fecha AAAA-MM-DD; si el día no existe en el mes destino queda en su último día (31 ene + 1 mes = 28 feb). */
function addMonthsIso(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(Math.min(d, lastDay))}`;
}

/** Número decimal a partir de texto ("450", "450.50", "450,50"); NaN si no es un número. */
function parseMoney(value: string): number {
  const text = value.trim().replace(',', '.');
  return text === '' ? NaN : Number(text);
}

@Component({
  selector: 'app-inquilino-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './inquilino-form.html',
  styleUrl: './inquilino-form.css',
})
export class InquilinoForm implements OnInit, AfterViewInit {
  inquilino = input<Inquilino | null>(null);
  propiedades = input<Propiedad[]>([]);
  saving = input(false);
  serverError = input<string | null>(null);
  serverField = input<string | null>(null);

  save = output<InquilinoRequest>();
  cancel = output<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('firstField', { static: true }) firstField!: ElementRef<HTMLInputElement>;

  readonly nombreMax = NOMBRE_MAX;
  readonly condicionesMax = CONDICIONES_MAX;
  readonly plazos = PLAZOS_CONTRATO;

  nombre = signal('');
  dni = signal('');
  telefono = signal('');
  email = signal('');
  propiedadId = signal<number | null>(null);
  habitacionId = signal<number | null>(null);
  fechaIngreso = signal(todayIso());
  diaPago = signal('');
  submitted = signal(false);

  // ---------- Contrato de arrendamiento (solo al registrar) ----------
  /** El contrato se genera junto al inquilino nuevo; al editar no se toca. */
  readonly contratoDisponible = computed(() => !this.inquilino());
  generarContrato = signal(true);
  plazo = signal<PlazoContrato>('SEIS_MESES');
  fechaInicio = signal(todayIso());
  /** Fecha de término escrita por el usuario; solo cuenta con plazo Personalizado. */
  fechaFinPersonalizada = signal('');
  rentaMensual = signal('');
  depositoGarantia = signal('');
  clausulaAllanamientoFuturo = signal(true);
  clausulaServiciosBasicos = signal(true);
  clausulaProhibicionSubarriendo = signal(true);
  clausulaNormasConvivencia = signal(true);
  condicionesAdicionales = signal('');
  /** Si el usuario ya escribió la renta, elegir otra habitación no la pisa. */
  private rentaEditada = false;

  /** Término mostrado (solo lectura) para 3/6/12 meses: mismo cálculo que hace el backend. */
  readonly fechaFinCalculada = computed(() => {
    const meses = this.plazos.find((p) => p.value === this.plazo())?.meses;
    return meses && isRealDate(this.fechaInicio()) ? addMonthsIso(this.fechaInicio(), meses) : '';
  });
  readonly esPersonalizado = computed(() => this.plazo() === 'PERSONALIZADO');

  habitaciones = signal<Habitacion[]>([]);
  loadingHabitaciones = signal(false);
  habitacionesError = signal<string | null>(null);

  /** Un inquilino retirado no puede cambiar de habitación (se muestra bloqueada). */
  readonly locked = computed(() => this.inquilino()?.estado === 'RETIRADO');

  /**
   * Al crear: solo DISPONIBLE o RESERVADA. Al editar un activo: además su habitación actual
   * (que está OCUPADA por él mismo).
   */
  readonly habitacionOptions = computed(() => {
    const current = this.inquilino();
    return this.habitaciones().filter(
      (h) => h.estado === 'DISPONIBLE' || h.estado === 'RESERVADA' || h.id === current?.habitacionId
    );
  });

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  constructor(private readonly habitacionesService: HabitacionesService) {
    // Si el backend dice que la habitación ya no está disponible, se refresca la lista.
    effect(() => {
      if (this.serverField() === 'habitacion' && this.propiedadId()) {
        this.loadHabitaciones();
      }
    });
  }

  ngOnInit(): void {
    const i = this.inquilino();
    if (!i) {
      this.propiedadId.set(this.propiedades()[0]?.id ?? null);
      this.loadHabitaciones();
      return;
    }
    this.nombre.set(i.nombre);
    this.dni.set(i.dni);
    this.telefono.set(i.telefono);
    this.email.set(i.email ?? '');
    this.propiedadId.set(i.propiedadId);
    this.habitacionId.set(i.habitacionId);
    this.fechaIngreso.set(i.fechaIngreso);
    this.diaPago.set(String(i.diaPago));
    if (!this.locked()) this.loadHabitaciones();
  }

  ngAfterViewInit(): void {
    this.firstField.nativeElement.focus();
  }

  // ---------- Habitaciones de la propiedad elegida ----------
  onPropiedadChange(id: number | null): void {
    this.propiedadId.set(id);
    this.habitacionId.set(null); // al cambiar la propiedad se vacía la habitación
    this.loadHabitaciones();
  }

  onHabitacionChange(id: number | null): void {
    this.habitacionId.set(id);
    // La renta se precarga con el precio de la habitación elegida, salvo que el usuario ya la haya escrito.
    const precio = this.habitaciones().find((h) => h.id === id)?.precioMensual;
    if (precio != null && !this.rentaEditada) this.rentaMensual.set(String(precio));
  }

  // ---------- Contrato ----------
  onRentaInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/[^0-9.,]/g, '');
    input.value = clean;
    this.rentaMensual.set(clean);
    this.rentaEditada = true;
  }

  onDepositoInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/[^0-9.,]/g, '');
    input.value = clean;
    this.depositoGarantia.set(clean);
  }

  private loadHabitaciones(): void {
    const propiedadId = this.propiedadId();
    if (!propiedadId) {
      this.habitaciones.set([]);
      return;
    }
    this.loadingHabitaciones.set(true);
    this.habitacionesError.set(null);
    this.habitacionesService.getAll(propiedadId).subscribe({
      next: (res) => {
        this.habitaciones.set(res.data ?? []);
        this.loadingHabitaciones.set(false);
      },
      error: (err) => {
        this.habitaciones.set([]);
        this.loadingHabitaciones.set(false);
        this.habitacionesError.set(apiErrorMessage(err));
      },
    });
  }

  habitacionLabel(h: Habitacion): string {
    return `Hab. ${h.numero} · ${h.tipo} (${estadoHabitacionLabel(h.estado)})`;
  }

  propiedadLabel(p: Propiedad): string {
    return `${p.nombre} (${p.ciudad?.nombre ?? 'Sin ciudad'})`;
  }

  serverErrorFor(field: FieldKey): string | null {
    return this.serverField() === field ? this.serverError() : null;
  }

  // ---------- Entradas con formato ----------
  /** DNI o Carné de Extranjería: solo letras y números, máximo 12, siempre como texto. */
  onDniInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
    input.value = clean;
    this.dni.set(clean);
  }

  // ---------- Validación ----------
  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};

    const nombre = this.nombre().trim();
    if (!nombre) errors.nombre = 'El nombre completo es obligatorio.';
    else if (nombre.length > NOMBRE_MAX) errors.nombre = `Máximo ${NOMBRE_MAX} caracteres.`;

    if (!DOCUMENTO_REGEX.test(this.dni())) errors.dni = 'Ingresa un DNI (8 dígitos) o un Carné de Extranjería (8 a 12 letras o números).';

    const telefono = this.telefono().trim();
    if (!telefono) errors.telefono = 'El teléfono es obligatorio.';
    else if (!TELEFONO_REGEX.test(telefono)) errors.telefono = 'Usa entre 6 y 20 caracteres: dígitos, +, espacios, paréntesis o guiones.';

    const email = this.email().trim();
    if (email && !EMAIL_REGEX.test(email)) errors.email = 'Ingresa un correo electrónico válido.';

    if (!this.propiedadId()) errors.propiedad = 'Selecciona una propiedad.';
    if (!this.habitacionId()) errors.habitacion = 'Selecciona una habitación.';

    if (!isRealDate(this.fechaIngreso())) errors.fecha = 'Ingresa una fecha de ingreso válida.';

    const dia = this.diaPago().trim();
    if (!/^\d+$/.test(dia) || Number(dia) < 1 || Number(dia) > 31) errors.dia = 'El día de pago debe estar entre 1 y 31.';

    if (this.contratoDisponible() && this.generarContrato()) Object.assign(errors, this.validateContrato());

    return errors;
  }

  private validateContrato(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};

    if (!this.plazo()) errors.plazo = 'Selecciona el plazo del contrato.';

    const inicio = this.fechaInicio();
    if (!isRealDate(inicio)) errors.fechaInicio = 'Ingresa una fecha de inicio válida.';

    if (this.esPersonalizado()) {
      const fin = this.fechaFinPersonalizada();
      if (!isRealDate(fin)) errors.fechaFin = 'Ingresa la fecha de término del contrato.';
      else if (isRealDate(inicio) && fin <= inicio) errors.fechaFin = 'La fecha de término debe ser posterior a la de inicio.';
    }

    const renta = parseMoney(this.rentaMensual());
    if (!Number.isFinite(renta) || renta <= 0) errors.renta = 'Ingresa una renta mensual mayor a 0.';

    const deposito = this.depositoGarantia().trim();
    if (deposito && (!Number.isFinite(parseMoney(deposito)) || parseMoney(deposito) < 0)) {
      errors.deposito = 'El depósito debe ser un monto válido (0 si no aplica).';
    }

    if (this.condicionesAdicionales().length > CONDICIONES_MAX) errors.condiciones = `Máximo ${CONDICIONES_MAX} caracteres.`;

    return errors;
  }

  /** Objeto "contrato" del POST; la fecha de término solo viaja con plazo Personalizado (en los demás la calcula el backend). */
  private buildContrato(): ContratoRequest {
    const contrato: ContratoRequest = {
      plazo: this.plazo(),
      fechaInicio: this.fechaInicio(),
      rentaMensual: parseMoney(this.rentaMensual()),
      depositoGarantia: parseMoney(this.depositoGarantia()) || 0,
      clausulaAllanamientoFuturo: this.clausulaAllanamientoFuturo(),
      clausulaServiciosBasicos: this.clausulaServiciosBasicos(),
      clausulaProhibicionSubarriendo: this.clausulaProhibicionSubarriendo(),
      clausulaNormasConvivencia: this.clausulaNormasConvivencia(),
      condicionesAdicionales: this.condicionesAdicionales().trim() || null,
    };
    if (this.esPersonalizado()) contrato.fechaFin = this.fechaFinPersonalizada();
    return contrato;
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    const conContrato = this.contratoDisponible() && this.generarContrato();

    this.save.emit({
      nombre: this.nombre().trim(),
      dni: this.dni(), // string: conserva los ceros a la izquierda
      telefono: this.telefono().trim(),
      email: this.email().trim() || null,
      propiedadId: this.propiedadId()!,
      habitacionId: this.habitacionId()!,
      fechaIngreso: this.fechaIngreso(),
      diaPago: Number(this.diaPago().trim()),
      // Sin contrato se omite el campo por completo.
      ...(conContrato ? { contrato: this.buildContrato() } : {}),
    });
  }

  // ---------- Diálogo ----------
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) this.cancel.emit();
  }

  @HostListener('keydown', ['$event'])
  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const focusables = Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving()) this.cancel.emit();
  }
}

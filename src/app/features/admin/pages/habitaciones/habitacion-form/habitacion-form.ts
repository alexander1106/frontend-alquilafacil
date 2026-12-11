import { AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ESTADOS_HABITACION,
  EstadoHabitacion,
  Habitacion,
  HabitacionRequest,
  MAX_SERVICIOS,
  SERVICIOS_SUGERIDOS,
  TIPOS_HABITACION,
} from '../../../../../core/models/habitacion.model';
import { Propiedad } from '../../../../../core/models/propiedad.model';
import { PhotoManager } from '../photo-manager/photo-manager';

const NUMERO_MAX = 30;
const TIPO_MAX = 50;
const DESCRIPCION_MAX = 1000;
const SERVICIO_MAX = 60;
const TELEFONO_REGEX = /^[0-9+()\s-]{6,20}$/;
const MONEY_REGEX = /^\d+(\.\d{1,2})?$/;

type FieldKey = 'propiedad' | 'numero' | 'tipo' | 'piso' | 'precio' | 'garantia' | 'telefono' | 'descripcion' | 'servicios';

@Component({
  selector: 'app-habitacion-form',
  standalone: true,
  imports: [FormsModule, PhotoManager],
  templateUrl: './habitacion-form.html',
  styleUrl: './habitacion-form.css',
})
export class HabitacionForm implements OnInit, AfterViewInit {
  habitacion = input<Habitacion | null>(null);
  propiedades = input<Propiedad[]>([]);
  saving = input(false);
  /** Error devuelto por el backend y el campo al que pertenece (si se pudo identificar). */
  serverError = input<string | null>(null);
  serverField = input<string | null>(null);

  save = output<HabitacionRequest>();
  cancel = output<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('firstField', { static: true }) firstField!: ElementRef<HTMLSelectElement>;

  readonly estados = ESTADOS_HABITACION;
  readonly numeroMax = NUMERO_MAX;
  readonly descripcionMax = DESCRIPCION_MAX;
  readonly maxServicios = MAX_SERVICIOS;
  readonly servicioMax = SERVICIO_MAX;

  propiedadId = signal<number | null>(null);
  numero = signal('');
  tipo = signal(TIPOS_HABITACION[0]);
  piso = signal('1');
  precio = signal('');
  garantia = signal('');
  estado = signal<EstadoHabitacion>('DISPONIBLE');
  telefono = signal('');
  descripcion = signal('');
  fotos = signal<string[]>([]);
  servicios = signal<string[]>([]);
  customServicio = signal('');
  customServicioError = signal<string | null>(null);
  uploading = signal(false);
  submitted = signal(false);

  /** Si la habitación trae un tipo que no está en la lista, se conserva como opción. */
  readonly tipos = computed(() => (TIPOS_HABITACION.includes(this.tipo()) || !this.tipo() ? TIPOS_HABITACION : [this.tipo(), ...TIPOS_HABITACION]));

  readonly catalogo = computed(() => {
    const extras = this.servicios().filter((s) => !SERVICIOS_SUGERIDOS.includes(s));
    return [...SERVICIOS_SUGERIDOS, ...extras];
  });

  readonly propiedadSeleccionada = computed(() => this.propiedades().find((p) => p.id === this.propiedadId()) ?? null);

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  ngOnInit(): void {
    const h = this.habitacion();
    if (!h) {
      this.propiedadId.set(this.propiedades()[0]?.id ?? null);
      return;
    }
    this.propiedadId.set(h.propiedadId);
    this.numero.set(h.numero);
    this.tipo.set(h.tipo);
    this.piso.set(String(h.piso));
    this.precio.set(String(h.precioMensual));
    this.garantia.set(h.garantia === null ? '' : String(h.garantia));
    this.estado.set(h.estado);
    this.telefono.set(h.telefonoContacto ?? '');
    this.descripcion.set(h.descripcion ?? '');
    this.fotos.set([...h.fotos]);
    this.servicios.set([...h.servicios]);
  }

  ngAfterViewInit(): void {
    this.firstField.nativeElement.focus();
  }

  label(p: Propiedad): string {
    return `${p.nombre} (${p.ciudad?.nombre ?? 'Sin ciudad'})`;
  }

  /** Error del backend que pertenece a este campo. */
  serverErrorFor(field: FieldKey): string | null {
    return this.serverField() === field ? this.serverError() : null;
  }

  // ---------- Servicios ----------
  isSelected(servicio: string): boolean {
    return this.servicios().includes(servicio);
  }

  toggleServicio(servicio: string): void {
    if (this.isSelected(servicio)) {
      this.servicios.update((list) => list.filter((s) => s !== servicio));
    } else if (this.servicios().length < MAX_SERVICIOS) {
      this.servicios.update((list) => [...list, servicio]);
    }
  }

  addCustomServicio(): void {
    const value = this.customServicio().trim();
    if (!value) return;
    if (value.length > SERVICIO_MAX) {
      this.customServicioError.set(`Máximo ${SERVICIO_MAX} caracteres.`);
      return;
    }
    if (this.servicios().length >= MAX_SERVICIOS) {
      this.customServicioError.set(`Máximo ${MAX_SERVICIOS} servicios.`);
      return;
    }
    if (this.servicios().some((s) => s.toLowerCase() === value.toLowerCase())) {
      this.customServicioError.set('Ese servicio ya está seleccionado.');
      return;
    }
    this.servicios.update((list) => [...list, value]);
    this.customServicio.set('');
    this.customServicioError.set(null);
  }

  // ---------- Validación ----------
  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};
    const prop = this.propiedadSeleccionada();

    if (!this.propiedadId()) errors.propiedad = 'Selecciona una propiedad.';

    const numero = this.numero().trim();
    if (!numero) errors.numero = 'El número de habitación es obligatorio.';
    else if (numero.length > NUMERO_MAX) errors.numero = `Máximo ${NUMERO_MAX} caracteres.`;

    const tipo = this.tipo().trim();
    if (!tipo) errors.tipo = 'El tipo de habitación es obligatorio.';
    else if (tipo.length > TIPO_MAX) errors.tipo = `Máximo ${TIPO_MAX} caracteres.`;

    const piso = this.piso().trim();
    if (!/^\d+$/.test(piso) || Number(piso) < 1) errors.piso = 'Ingresa un piso entero mayor o igual a 1.';
    else if (prop && Number(piso) > prop.numeroPisos) {
      errors.piso = `Esta propiedad tiene ${prop.numeroPisos} ${prop.numeroPisos === 1 ? 'piso' : 'pisos'}.`;
    }

    const precio = this.precio().trim().replace(',', '.');
    if (!MONEY_REGEX.test(precio) || Number(precio) <= 0) errors.precio = 'Ingresa un precio mayor a 0 (hasta 2 decimales).';

    const garantia = this.garantia().trim().replace(',', '.');
    if (garantia && !MONEY_REGEX.test(garantia)) errors.garantia = 'Ingresa un monto válido (0 o más, hasta 2 decimales).';

    const telefono = this.telefono().trim();
    if (telefono && !TELEFONO_REGEX.test(telefono)) {
      errors.telefono = 'Usa entre 6 y 20 caracteres: dígitos, +, espacios, paréntesis o guiones.';
    }

    if (this.descripcion().trim().length > DESCRIPCION_MAX) errors.descripcion = `Máximo ${DESCRIPCION_MAX} caracteres.`;

    return errors;
  }

  submit(): void {
    if (this.saving() || this.uploading()) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    const garantia = this.garantia().trim().replace(',', '.');
    this.save.emit({
      propiedadId: this.propiedadId()!,
      numero: this.numero().trim(),
      tipo: this.tipo().trim(),
      piso: Number(this.piso().trim()),
      precioMensual: Number(this.precio().trim().replace(',', '.')),
      garantia: garantia ? Number(garantia) : null,
      estado: this.estado(),
      telefonoContacto: this.telefono().trim() || null,
      descripcion: this.descripcion().trim() || null,
      fotos: this.fotos(),
      servicios: this.servicios().map((s) => s.trim()).filter((s) => s.length > 0),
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
      this.dialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]):not([type="file"]), select:not([disabled]), textarea:not([disabled])'
      )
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

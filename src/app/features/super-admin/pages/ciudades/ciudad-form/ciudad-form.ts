import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ciudad, CiudadRequest } from '../../../../../core/models/ciudad.model';
import { DEPARTAMENTOS_PERU, canonicalDepartamento } from '../../../../../core/data/departamentos-peru';

export const NOMBRE_MAX = 100;
export const DEPARTAMENTO_MAX = 100;
export const NOTAS_MAX = 250;
const DEPARTAMENTO_POR_DEFECTO = 'San Martín';

interface FieldErrors {
  nombre?: string;
  departamento?: string;
  notas?: string;
}

@Component({
  selector: 'app-ciudad-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './ciudad-form.html',
  styleUrl: './ciudad-form.css',
})
export class CiudadForm implements OnInit, AfterViewInit {
  @Input() ciudad: Ciudad | null = null;
  @Input() saving = false;
  /** Error devuelto por el backend (400/403/500...). */
  @Input() serverError: string | null = null;
  /** Campo al que pertenece el error del backend (ej. 409 por nombre duplicado). */
  @Input() serverField: 'nombre' | null = null;

  @Output() save = new EventEmitter<CiudadRequest>();
  @Output() cancel = new EventEmitter<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('nombreInput', { static: true }) nombreInput!: ElementRef<HTMLInputElement>;

  readonly departamentos = DEPARTAMENTOS_PERU;

  /** Si la ciudad trae un valor antiguo que no está en la lista oficial, se conserva como opción extra. */
  get departamentoExtra(): string | null {
    const value = this.departamento().trim();
    return value && !DEPARTAMENTOS_PERU.includes(value) ? value : null;
  }

  readonly nombreMax = NOMBRE_MAX;
  readonly departamentoMax = DEPARTAMENTO_MAX;
  readonly notasMax = NOTAS_MAX;

  nombre = signal('');
  departamento = signal('');
  notas = signal('');
  activo = signal(true);
  destacado = signal(false);

  submitted = signal(false);
  readonly errors = computed<FieldErrors>(() => (this.submitted() ? this.validate() : {}));

  ngOnInit(): void {
    const c = this.ciudad;
    if (c) {
      this.nombre.set(c.nombre);
      // Ciudades antiguas pueden venir sin departamento: se deja vacío para obligar a completarlo.
      this.departamento.set(canonicalDepartamento(c.departamento));
      this.notas.set(c.notas ?? '');
      this.activo.set(c.activo);
      this.destacado.set(c.destacado);
    } else {
      this.departamento.set(DEPARTAMENTO_POR_DEFECTO);
    }
  }

  ngAfterViewInit(): void {
    this.nombreInput.nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving) this.cancel.emit();
  }

  @HostListener('keydown', ['$event'])
  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const focusables = Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')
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
    if (event.target === event.currentTarget && !this.saving) this.cancel.emit();
  }

  private validate(): FieldErrors {
    const errors: FieldErrors = {};

    const nombre = this.nombre().trim();
    if (!nombre) errors.nombre = 'El nombre de la ciudad es obligatorio.';
    else if (nombre.length > NOMBRE_MAX) errors.nombre = `Máximo ${NOMBRE_MAX} caracteres.`;

    const departamento = this.departamento().trim();
    if (!departamento) errors.departamento = 'El departamento o región es obligatorio.';
    else if (departamento.length > DEPARTAMENTO_MAX) errors.departamento = `Máximo ${DEPARTAMENTO_MAX} caracteres.`;

    if (this.notas().trim().length > NOTAS_MAX) errors.notas = `Máximo ${NOTAS_MAX} caracteres.`;

    return errors;
  }

  submit(): void {
    if (this.saving) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    this.save.emit({
      nombre: this.nombre().trim(),
      departamento: this.departamento().trim(),
      notas: this.notas().trim() || null,
      activo: this.activo(),
      destacado: this.destacado(),
    });
  }
}

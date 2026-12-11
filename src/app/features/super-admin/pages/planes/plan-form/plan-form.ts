import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CUARTOS_ILIMITADOS, Plan, PlanRequest } from '../../../../../core/models/plan.model';
import { BenefitsEditor } from '../benefits-editor/benefits-editor';

export const NOMBRE_MAX = 100;
export const DESCRIPCION_MAX = 300;
export const BENEFICIO_MAX = 200;

interface FieldErrors {
  nombre?: string;
  precio?: string;
  limite?: string;
  propiedades?: string;
  descripcion?: string;
  beneficios?: string;
}

@Component({
  selector: 'app-plan-form',
  standalone: true,
  imports: [FormsModule, BenefitsEditor],
  templateUrl: './plan-form.html',
  styleUrl: './plan-form.css',
})
export class PlanForm implements OnInit, AfterViewInit {
  @Input() plan: Plan | null = null;
  @Input() saving = false;
  @Input() serverError: string | null = null;

  @Output() save = new EventEmitter<PlanRequest>();
  @Output() cancel = new EventEmitter<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('nombreInput', { static: true }) nombreInput!: ElementRef<HTMLInputElement>;

  readonly nombreMax = NOMBRE_MAX;
  readonly descripcionMax = DESCRIPCION_MAX;
  readonly beneficioMax = BENEFICIO_MAX;

  nombre = signal('');
  precio = signal('');
  limite = signal('');
  ilimitadas = signal(false);
  propiedades = signal('');
  propiedadesIlimitadas = signal(false);
  descripcion = signal('');
  destacado = signal(false);
  activo = signal(true);
  beneficios = signal<string[]>([]);

  submitted = signal(false);
  readonly errors = computed<FieldErrors>(() => (this.submitted() ? this.validate() : {}));

  ngOnInit(): void {
    const p = this.plan;
    if (!p) return;
    this.nombre.set(p.nombre);
    this.precio.set(String(p.precioMensual));
    this.ilimitadas.set(p.cuartosLimite === CUARTOS_ILIMITADOS);
    this.limite.set(String(p.cuartosLimite));
    this.propiedadesIlimitadas.set(p.propiedadesLimite === CUARTOS_ILIMITADOS);
    this.propiedades.set(String(p.propiedadesLimite));
    this.descripcion.set(p.descripcion ?? '');
    this.destacado.set(p.destacado);
    this.activo.set(p.activo);
    this.beneficios.set([...p.beneficios]);
  }

  ngAfterViewInit(): void {
    this.nombreInput.nativeElement.focus();
  }

  onIlimitadasChange(checked: boolean): void {
    this.ilimitadas.set(checked);
    this.limite.set(checked ? String(CUARTOS_ILIMITADOS) : '');
  }

  onPropiedadesIlimitadasChange(checked: boolean): void {
    this.propiedadesIlimitadas.set(checked);
    this.propiedades.set(checked ? String(CUARTOS_ILIMITADOS) : '');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving) this.cancel.emit();
  }

  @HostListener('keydown', ['$event'])
  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const focusables = Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled])'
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
    if (event.target === event.currentTarget && !this.saving) this.cancel.emit();
  }

  private validate(): FieldErrors {
    const errors: FieldErrors = {};

    const nombre = this.nombre().trim();
    if (!nombre) errors.nombre = 'El nombre del plan es obligatorio.';
    else if (nombre.length > NOMBRE_MAX) errors.nombre = `Máximo ${NOMBRE_MAX} caracteres.`;

    const precio = this.precio().trim().replace(',', '.');
    if (!precio) errors.precio = 'El precio mensual es obligatorio.';
    // 0 es válido: el plan gratuito cuesta S/ 0.
    else if (!/^\d+(\.\d{1,2})?$/.test(precio)) errors.precio = 'Ingresa un número con hasta 2 decimales (0 para plan gratuito).';

    const propiedades = this.propiedades().trim();
    if (!propiedades) errors.propiedades = 'El límite de propiedades es obligatorio.';
    else if (!/^\d+$/.test(propiedades) || Number(propiedades) <= 0) errors.propiedades = 'Ingresa un entero mayor a 0.';

    const limite = this.limite().trim();
    if (!limite) errors.limite = 'El límite de habitaciones es obligatorio.';
    else if (!/^\d+$/.test(limite) || Number(limite) <= 0) errors.limite = 'Ingresa un entero mayor a 0.';

    if (this.descripcion().length > DESCRIPCION_MAX) errors.descripcion = `Máximo ${DESCRIPCION_MAX} caracteres.`;

    if (this.beneficios().some((b) => b.trim().length > BENEFICIO_MAX)) {
      errors.beneficios = `Cada beneficio admite hasta ${BENEFICIO_MAX} caracteres.`;
    }

    return errors;
  }

  submit(): void {
    if (this.saving) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    this.save.emit({
      nombre: this.nombre().trim(),
      precioMensual: Number(this.precio().trim().replace(',', '.')),
      propiedadesLimite: Number(this.propiedades().trim()),
      cuartosLimite: Number(this.limite().trim()),
      descripcion: this.descripcion().trim() || null,
      destacado: this.destacado(),
      beneficios: this.beneficios()
        .map((b) => b.trim())
        .filter((b) => b.length > 0),
      activo: this.activo(),
    });
  }
}

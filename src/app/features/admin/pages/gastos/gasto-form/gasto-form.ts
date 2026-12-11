import { AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CATEGORIAS_GASTO, Gasto, GastoCategoria, GastoRequest } from '../../../../../core/models/gasto.model';
import { Propiedad } from '../../../../../core/models/propiedad.model';

const DESCRIPCION_MAX = 200;

type FieldKey = 'propiedad' | 'descripcion' | 'monto' | 'fecha';

/** Hoy como "AAAA-MM-DD" en hora local. */
function hoyIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

@Component({
  selector: 'app-gasto-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './gasto-form.html',
  styleUrl: './gasto-form.css',
})
export class GastoForm implements OnInit, AfterViewInit {
  gasto = input<Gasto | null>(null);
  propiedades = input<Propiedad[]>([]);
  saving = input(false);
  serverError = input<string | null>(null);
  serverField = input<string | null>(null);

  save = output<GastoRequest>();
  cancel = output<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('firstField', { static: true }) firstField!: ElementRef<HTMLSelectElement>;

  readonly categorias = CATEGORIAS_GASTO;
  readonly descripcionMax = DESCRIPCION_MAX;

  propiedadId = signal<number | null>(null);
  categoria = signal<GastoCategoria>('OTROS');
  descripcion = signal('');
  monto = signal<number | null>(null);
  fecha = signal('');
  submitted = signal(false);

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  ngOnInit(): void {
    const g = this.gasto();
    if (!g) {
      this.propiedadId.set(this.propiedades()[0]?.id ?? null);
      this.fecha.set(hoyIso());
      return;
    }
    this.propiedadId.set(g.propiedadId);
    this.categoria.set(g.categoria);
    this.descripcion.set(g.descripcion);
    this.monto.set(g.monto);
    this.fecha.set(g.fecha);
  }

  ngAfterViewInit(): void {
    this.firstField.nativeElement.focus();
  }

  propiedadLabel(p: Propiedad): string {
    return `${p.nombre} (${p.ciudad?.nombre ?? 'Sin ciudad'})`;
  }

  serverErrorFor(field: FieldKey): string | null {
    return this.serverField() === field ? this.serverError() : null;
  }

  // ---------- Validación ----------
  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};

    if (!this.propiedadId()) errors.propiedad = 'Selecciona una propiedad.';

    const descripcion = this.descripcion().trim();
    if (!descripcion) errors.descripcion = 'Describe el gasto.';
    else if (descripcion.length > DESCRIPCION_MAX) errors.descripcion = `Máximo ${DESCRIPCION_MAX} caracteres.`;

    const monto = this.monto();
    if (monto === null || !(monto > 0)) errors.monto = 'Ingresa un monto mayor a 0.';
    else if (monto > 999999.99) errors.monto = 'El monto no puede superar S/ 999,999.99.';

    if (!this.fecha()) errors.fecha = 'Elige la fecha del gasto.';

    return errors;
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    const payload: GastoRequest = {
      propiedadId: this.propiedadId()!,
      categoria: this.categoria(),
      descripcion: this.descripcion().trim(),
      monto: this.monto()!,
      fecha: this.fecha(),
    };
    this.save.emit(payload);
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

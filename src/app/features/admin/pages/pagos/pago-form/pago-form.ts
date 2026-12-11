import { AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ESTADOS_PAGO, METODOS_PAGO, MetodoPago, Pago, PagoEstado, PagoRequest } from '../../../../../core/models/pago.model';
import { Inquilino } from '../../../../../core/models/inquilino.model';

const NOTAS_MAX = 300;

type FieldKey = 'inquilino' | 'periodo' | 'monto';

/** Hoy como "AAAA-MM-DD" en hora local. */
function hoyIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

@Component({
  selector: 'app-pago-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './pago-form.html',
  styleUrl: './pago-form.css',
})
export class PagoForm implements OnInit, AfterViewInit {
  pago = input<Pago | null>(null);
  inquilinos = input<Inquilino[]>([]);
  saving = input(false);
  serverError = input<string | null>(null);
  serverField = input<string | null>(null);

  save = output<PagoRequest>();
  cancel = output<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('firstField', { static: true }) firstField!: ElementRef<HTMLSelectElement>;

  readonly estados = ESTADOS_PAGO;
  readonly metodos = METODOS_PAGO;
  readonly notasMax = NOTAS_MAX;

  inquilinoId = signal<number | null>(null);
  /** "AAAA-MM", el formato del input type="month". */
  periodo = signal('');
  monto = signal<number | null>(null);
  fechaVencimiento = signal('');
  estado = signal<PagoEstado>('PENDIENTE');
  fechaPago = signal('');
  metodo = signal<MetodoPago>('EFECTIVO');
  notas = signal('');
  submitted = signal(false);

  /** Inquilinos activos; en edición se conserva el del pago aunque ya se haya retirado. */
  readonly opciones = computed(() => {
    const actual = this.pago()?.inquilinoId;
    return this.inquilinos().filter((i) => i.estado === 'ACTIVO' || i.id === actual);
  });

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  ngOnInit(): void {
    const p = this.pago();
    if (!p) {
      this.periodo.set(hoyIso().slice(0, 7));
      this.onInquilinoChange(this.opciones()[0]?.id ?? null);
      return;
    }
    this.inquilinoId.set(p.inquilinoId);
    this.periodo.set(p.periodo.slice(0, 7));
    this.monto.set(p.monto);
    this.fechaVencimiento.set(p.fechaVencimiento);
    this.estado.set(p.estado);
    this.fechaPago.set(p.fechaPago ?? '');
    this.metodo.set(p.metodo ?? 'EFECTIVO');
    this.notas.set(p.notas ?? '');
  }

  ngAfterViewInit(): void {
    this.firstField.nativeElement.focus();
  }

  /** En un pago nuevo, propone la renta del contrato vigente del inquilino. */
  onInquilinoChange(id: number | null): void {
    this.inquilinoId.set(id);
    if (this.pago()) return;
    const renta = this.inquilinos().find((i) => i.id === id)?.contratoActivo?.rentaMensual;
    this.monto.set(renta ?? null);
  }

  /** Al cambiar el mes, el vencimiento anterior ya no corresponde: se vacía y el backend lo calcula. */
  onPeriodoChange(valor: string): void {
    this.periodo.set(valor);
    this.fechaVencimiento.set('');
  }

  inquilinoLabel(i: Inquilino): string {
    return `${i.nombre} · ${i.propiedadNombre} · Hab. ${i.habitacionNumero}`;
  }

  serverErrorFor(field: FieldKey): string | null {
    return this.serverField() === field ? this.serverError() : null;
  }

  // ---------- Validación ----------
  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};

    if (!this.inquilinoId()) errors.inquilino = 'Selecciona un inquilino.';
    if (!/^\d{4}-\d{2}$/.test(this.periodo())) errors.periodo = 'Elige el mes a cobrar.';

    const monto = this.monto();
    if (monto === null || !(monto > 0)) errors.monto = 'Ingresa un monto mayor a 0.';
    else if (monto > 999999.99) errors.monto = 'El monto no puede superar S/ 999,999.99.';

    return errors;
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    const pagado = this.estado() === 'PAGADO';

    const payload: PagoRequest = {
      inquilinoId: this.inquilinoId()!,
      periodo: `${this.periodo()}-01`,
      monto: this.monto()!,
      fechaVencimiento: this.fechaVencimiento() || null,
      estado: this.estado(),
      fechaPago: pagado ? this.fechaPago() || hoyIso() : null,
      metodo: pagado ? this.metodo() : null,
      notas: this.notas().trim() || null,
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

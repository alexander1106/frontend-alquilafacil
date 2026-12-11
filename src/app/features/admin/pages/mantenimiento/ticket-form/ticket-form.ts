import { AfterViewInit, Component, ElementRef, HostListener, OnInit, ViewChild, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HabitacionesService } from '../../../../../core/services/habitaciones.service';
import { Habitacion } from '../../../../../core/models/habitacion.model';
import {
  ESTADOS_TICKET,
  PRIORIDADES_TICKET,
  Ticket,
  TicketCreateRequest,
  TicketEstado,
  TicketPrioridad,
  TicketUpdateRequest,
} from '../../../../../core/models/ticket.model';
import { Propiedad } from '../../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../../core/utils/api-error';

const PROBLEMA_MAX = 200;
const DETALLES_MAX = 1000;

type FieldKey = 'propiedad' | 'habitacion' | 'problema';

@Component({
  selector: 'app-ticket-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './ticket-form.html',
  styleUrl: './ticket-form.css',
})
export class TicketForm implements OnInit, AfterViewInit {
  ticket = input<Ticket | null>(null);
  propiedades = input<Propiedad[]>([]);
  saving = input(false);
  serverError = input<string | null>(null);
  serverField = input<string | null>(null);

  save = output<TicketCreateRequest | TicketUpdateRequest>();
  cancel = output<void>();

  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLElement>;
  @ViewChild('firstField', { static: true }) firstField!: ElementRef<HTMLSelectElement>;

  readonly prioridades = PRIORIDADES_TICKET;
  readonly estados = ESTADOS_TICKET;
  readonly problemaMax = PROBLEMA_MAX;
  readonly detallesMax = DETALLES_MAX;

  propiedadId = signal<number | null>(null);
  habitacionId = signal<number | null>(null);
  problema = signal('');
  prioridad = signal<TicketPrioridad>('MEDIA');
  estado = signal<TicketEstado>('ABIERTO');
  detalles = signal('');
  submitted = signal(false);

  habitaciones = signal<Habitacion[]>([]);
  loadingHabitaciones = signal(false);
  habitacionesError = signal<string | null>(null);

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  constructor(private readonly habitacionesService: HabitacionesService) {}

  ngOnInit(): void {
    const t = this.ticket();
    if (!t) {
      this.propiedadId.set(this.propiedades()[0]?.id ?? null);
      this.loadHabitaciones();
      return;
    }
    this.propiedadId.set(t.propiedadId);
    this.habitacionId.set(t.habitacionId);
    this.problema.set(t.problema);
    this.prioridad.set(t.prioridad);
    this.estado.set(t.estado);
    this.detalles.set(t.detalles ?? '');
    this.loadHabitaciones();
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

  propiedadLabel(p: Propiedad): string {
    return `${p.nombre} (${p.ciudad?.nombre ?? 'Sin ciudad'})`;
  }

  habitacionLabel(h: Habitacion): string {
    return `Hab. ${h.numero} · ${h.tipo}`;
  }

  serverErrorFor(field: FieldKey): string | null {
    return this.serverField() === field ? this.serverError() : null;
  }

  // ---------- Validación ----------
  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};

    if (!this.propiedadId()) errors.propiedad = 'Selecciona una propiedad.';
    if (!this.habitacionId()) errors.habitacion = 'Selecciona una habitación.';

    const problema = this.problema().trim();
    if (!problema) errors.problema = 'Describe el problema o avería.';
    else if (problema.length > PROBLEMA_MAX) errors.problema = `Máximo ${PROBLEMA_MAX} caracteres.`;

    return errors;
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    if (Object.keys(this.validate()).length > 0) return;

    const problema = this.problema().trim();
    const detalles = this.detalles().trim() || null;

    if (this.ticket()) {
      const payload: TicketUpdateRequest = {
        propiedadId: this.propiedadId(),
        habitacionId: this.habitacionId(),
        problema,
        prioridad: this.prioridad(),
        estado: this.estado(),
        detalles,
      };
      this.save.emit(payload);
    } else {
      const payload: TicketCreateRequest = {
        propiedadId: this.propiedadId()!,
        habitacionId: this.habitacionId()!,
        problema,
        prioridad: this.prioridad(),
        detalles,
      };
      this.save.emit(payload);
    }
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

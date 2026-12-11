import { AfterViewInit, Component, ElementRef, HostListener, ViewChild, computed, input, output } from '@angular/core';
import { Contrato } from '../../../../../core/models/contrato.model';
import { Habitacion } from '../../../../../core/models/habitacion.model';
import { Inquilino } from '../../../../../core/models/inquilino.model';
import { Propiedad } from '../../../../../core/models/propiedad.model';
import { formatMoney } from '../../../../../core/utils/format';

const ORDINALES = ['PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA', 'DÉCIMA'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Clase que el estilo global de impresión (styles.css) usa para imprimir solo el documento. */
const PRINT_CLASS = 'printing-contrato';

type ClausulaKey = 'allanamiento' | 'servicios' | 'subarriendo' | 'convivencia' | 'condiciones';

@Component({
  selector: 'app-contrato-documento',
  standalone: true,
  templateUrl: './contrato-documento.html',
  styleUrl: './contrato-documento.css',
})
export class ContratoDocumento implements AfterViewInit {
  inquilino = input.required<Inquilino>();
  contrato = input.required<Contrato>();
  propiedad = input<Propiedad | null>(null);
  habitacion = input<Habitacion | null>(null);

  close = output<void>();

  @ViewChild('closeBtn', { static: true }) closeBtn!: ElementRef<HTMLButtonElement>;

  readonly formatMoney = formatMoney;

  readonly ciudad = computed(() => this.propiedad()?.ciudad?.nombre ?? this.habitacion()?.ciudadNombre ?? '');
  readonly propietarioNombre = computed(() => this.propiedad()?.propietario?.nombre ?? '');
  readonly propietarioDni = computed(() => {
    const dni = this.propiedad()?.propietario?.['dni'];
    return typeof dni === 'string' && dni ? dni : null;
  });

  readonly renta = computed(() => this.contrato().rentaMensual ?? this.habitacion()?.precioMensual ?? null);
  readonly deposito = computed(() => this.contrato().depositoGarantia ?? 0);

  /**
   * Cláusulas opcionales según lo marcado al crear el contrato. Si la API no devolvió el flag
   * (undefined) se asume la opción por defecto (incluida), igual que el backend.
   */
  readonly extras = computed(() => {
    const c = this.contrato();
    const keys: ClausulaKey[] = [];
    if (c.clausulaAllanamientoFuturo !== false) keys.push('allanamiento');
    if (c.clausulaServiciosBasicos !== false) keys.push('servicios');
    if (c.clausulaProhibicionSubarriendo !== false) keys.push('subarriendo');
    if (c.clausulaNormasConvivencia !== false) keys.push('convivencia');
    if (c.condicionesAdicionales?.trim()) keys.push('condiciones');
    // Las 4 primeras cláusulas son fijas (objeto, plazo, renta, depósito).
    return keys.map((key, i) => ({ key, ordinal: ORDINALES[4 + i] ?? `${5 + i}.ª` }));
  });

  ngAfterViewInit(): void {
    this.closeBtn.nativeElement.focus();
  }

  /** "AAAA-MM-DD" -> "15 de agosto de 2023" (sin pasar por Date para evitar desfases de zona horaria). */
  fechaLarga(iso: string | null | undefined): string {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return `${d} de ${MESES[m - 1] ?? ''} de ${y}`;
  }

  /** Imprime solo el documento: styles.css oculta todo lo demás mientras la clase está en <body>. */
  print(): void {
    const body = document.body;
    const cleanup = () => {
      body.classList.remove(PRINT_CLASS);
      window.removeEventListener('afterprint', cleanup);
    };
    body.classList.add(PRINT_CLASS);
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  whatsappUrl(): string {
    const i = this.inquilino();
    const c = this.contrato();
    const digits = i.telefono.replace(/\D/g, '');
    const number = digits.length === 9 ? `51${digits}` : digits;
    const renta = this.renta();
    const lineas = [
      `Hola ${i.nombre}, te comparto los datos de tu contrato de arrendamiento:`,
      `• Habitación ${i.habitacionNumero} - ${i.propiedadNombre}`,
      `• Vigencia: ${this.fechaLarga(c.fechaInicio)} al ${this.fechaLarga(c.fechaFin)}`,
      renta != null ? `• Renta mensual: ${formatMoney(renta)}` : '',
      `• Día de pago: ${i.diaPago} de cada mes`,
    ].filter(Boolean);
    return `https://wa.me/${number}?text=${encodeURIComponent(lineas.join('\n'))}`;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close.emit();
  }
}

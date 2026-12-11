import { Component, ElementRef, HostListener, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { InquilinosService } from '../../../core/services/inquilinos.service';
import { HabitacionesService } from '../../../core/services/habitaciones.service';
import { PropiedadesService } from '../../../core/services/propiedades.service';
import { Inquilino } from '../../../core/models/inquilino.model';
import { Habitacion } from '../../../core/models/habitacion.model';
import { Propiedad } from '../../../core/models/propiedad.model';

const MIN_CARACTERES = 2;
const POR_GRUPO = 5;

interface Resultado {
  titulo: string;
  detalle: string;
  /** Pantalla a la que lleva; llega con ?q= para que la lista ya salga filtrada. */
  ruta: string;
  busqueda: string;
}

interface Grupo {
  nombre: string;
  items: Resultado[];
}

/** Normaliza para comparar sin importar mayúsculas ni tildes. */
function limpiar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Búsqueda global del encabezado: encuentra inquilinos, habitaciones y propiedades
 * del propietario. Los datos se cargan la primera vez que se usa el campo.
 */
@Component({
  selector: 'app-busqueda-global',
  standalone: true,
  templateUrl: './busqueda-global.html',
  styleUrl: './busqueda-global.css',
})
export class BusquedaGlobal {
  readonly minCaracteres = MIN_CARACTERES;

  query = signal('');
  open = signal(false);
  loading = signal(false);
  error = signal(false);

  private cargado = false;
  private readonly inquilinos = signal<Inquilino[]>([]);
  private readonly habitaciones = signal<Habitacion[]>([]);
  private readonly propiedades = signal<Propiedad[]>([]);

  readonly listo = computed(() => this.query().trim().length >= MIN_CARACTERES);

  readonly grupos = computed<Grupo[]>(() => {
    if (!this.listo()) return [];
    const term = limpiar(this.query().trim());
    const coincide = (...campos: (string | null | undefined)[]) => campos.some((c) => limpiar(c ?? '').includes(term));

    const grupos: Grupo[] = [
      {
        nombre: 'Inquilinos',
        items: this.inquilinos()
          // La pantalla de inquilinos abre mostrando solo los activos: un retirado sería un callejón sin salida.
          .filter((i) => i.estado === 'ACTIVO' && coincide(i.nombre, i.dni, i.telefono))
          .slice(0, POR_GRUPO)
          .map((i) => ({
            titulo: i.nombre,
            detalle: `${i.propiedadNombre} · Hab. ${i.habitacionNumero}`,
            ruta: '/admin/inquilinos',
            busqueda: i.nombre,
          })),
      },
      {
        nombre: 'Habitaciones',
        items: this.habitaciones()
          .filter((h) => coincide(h.numero, h.tipo, h.propiedadNombre))
          .slice(0, POR_GRUPO)
          .map((h) => ({
            titulo: `Hab. ${h.numero} · ${h.tipo}`,
            detalle: h.propiedadNombre,
            ruta: '/admin/habitaciones',
            busqueda: h.numero,
          })),
      },
      {
        nombre: 'Propiedades',
        items: this.propiedades()
          .filter((p) => coincide(p.nombre, p.direccion, p.ciudad?.nombre))
          .slice(0, POR_GRUPO)
          .map((p) => ({
            titulo: p.nombre,
            detalle: `${p.direccion} · ${p.ciudad?.nombre ?? ''}`,
            ruta: '/admin/propiedades',
            busqueda: p.nombre,
          })),
      },
    ];

    return grupos.filter((g) => g.items.length > 0);
  });

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly router: Router,
    private readonly inquilinosService: InquilinosService,
    private readonly habitacionesService: HabitacionesService,
    private readonly propiedadesService: PropiedadesService
  ) {}

  onFocus(): void {
    this.open.set(true);
    this.cargarDatos();
  }

  onInput(valor: string): void {
    this.query.set(valor);
    this.open.set(true);
    this.cargarDatos();
  }

  private cargarDatos(): void {
    if (this.cargado || this.loading()) return;
    this.loading.set(true);
    this.error.set(false);

    forkJoin({
      inquilinos: this.inquilinosService.getAll(),
      habitaciones: this.habitacionesService.getAll(),
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.inquilinos.set(res.inquilinos.data ?? []);
        this.habitaciones.set(res.habitaciones.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.cargado = true;
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set(true);
      },
    });
  }

  ir(r: Resultado): void {
    this.open.set(false);
    this.query.set('');
    this.router.navigate([r.ruta], { queryParams: { q: r.busqueda } });
  }

  limpiar(): void {
    this.query.set('');
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
  }
}

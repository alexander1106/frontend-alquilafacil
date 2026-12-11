import { TemaCatalogo } from '../../../../core/services/tema-catalogo';
import { CatalogoEncabezado } from '../../components/catalogo-encabezado/catalogo-encabezado';
import { Component, computed, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CuartosService } from '../../../../core/services/cuartos.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Cuarto, CuartosFiltros, CuartosQuery, estadoCuartoLabel } from '../../../../core/models/cuarto.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { fotoUrl } from '../../../../core/utils/foto-url';
import { formatMoney } from '../../../../core/utils/format';

const SEARCH_DEBOUNCE_MS = 400;

@Component({
  selector: 'app-catalogo-publico',
  standalone: true,
  imports: [FormsModule, RouterLink, CatalogoEncabezado],
  host: { '[class.claro]': 'tema.claro()' },
  templateUrl: './catalogo-publico.html',
  styleUrls: ['./catalogo-publico.css', './catalogo-publico.claro.css'],
})
export class CatalogoPublico {
  readonly tema = inject(TemaCatalogo);
  readonly fotoUrl = fotoUrl;
  readonly formatMoney = formatMoney;
  readonly estadoLabel = estadoCuartoLabel;
  readonly currentYear = new Date().getFullYear();

  filtros = signal<CuartosFiltros | null>(null);

  cuartos = signal<Cuarto[]>([]);
  loading = signal(true);
  loadError = signal<string | null>(null);

  ciudadId = signal<number | null>(null);
  tipo = signal<string | null>(null);
  precioMax = signal<number | null>(null);
  q = signal('');
  soloDisponibles = signal(true);

  private readonly initialPrecioMax: number | null;
  private readonly searchTrigger$ = new Subject<void>();

  /** "Solo Disponibles (N)": el total del backend si no hay más filtros activos, o el resultado actual. */
  readonly disponiblesCount = computed(() => {
    const f = this.filtros();
    const sinOtrosFiltros =
      this.ciudadId() == null &&
      !this.tipo() &&
      !this.q().trim() &&
      (this.precioMax() == null || (f && this.precioMax() === f.precioMaximo));
    if (sinOtrosFiltros && f) return f.total;
    return this.cuartos().length;
  });

  constructor(
    private readonly cuartosService: CuartosService,
    private readonly toast: ToastService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {
    const qp = route.snapshot.queryParamMap;
    this.ciudadId.set(qp.has('ciudadId') ? Number(qp.get('ciudadId')) : null);
    this.tipo.set(qp.get('tipo'));
    this.q.set(qp.get('q') ?? '');
    this.soloDisponibles.set(qp.get('soloDisponibles') !== 'false');
    this.initialPrecioMax = qp.has('precioMax') ? Number(qp.get('precioMax')) : null;

    this.searchTrigger$.pipe(debounceTime(SEARCH_DEBOUNCE_MS), takeUntilDestroyed()).subscribe(() => this.fetchCuartos());

    this.loadFiltros();
  }

  private loadFiltros(): void {
    this.cuartosService.getFiltros().subscribe({
      next: (res) => {
        this.filtros.set(res.data);
        this.precioMax.set(this.initialPrecioMax ?? res.data.precioMaximo);
        this.fetchCuartos();
      },
      error: () => {
        // Sin el catálogo de filtros seguimos mostrando el listado (los selects quedan vacíos).
        this.fetchCuartos();
      },
    });
  }

  fetchCuartos(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.syncUrl();
    this.cuartosService.getAll(this.buildQuery()).subscribe({
      next: (res) => {
        this.cuartos.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err, 'No se pudo cargar el catálogo. Intenta nuevamente.'));
      },
    });
  }

  private buildQuery(): CuartosQuery {
    const query: CuartosQuery = { soloDisponibles: this.soloDisponibles() };
    if (this.ciudadId() != null) query.ciudadId = this.ciudadId()!;
    if (this.tipo()) query.tipo = this.tipo()!;
    if (this.precioMax() != null) query.precioMax = this.precioMax()!;
    if (this.q().trim()) query.q = this.q().trim();
    return query;
  }

  /** Refleja los filtros activos en la URL para que "Copiar link" comparta exactamente esta búsqueda. */
  private syncUrl(): void {
    const queryParams: Record<string, string | number> = {};
    if (this.ciudadId() != null) queryParams['ciudadId'] = this.ciudadId()!;
    if (this.tipo()) queryParams['tipo'] = this.tipo()!;
    if (this.precioMax() != null) queryParams['precioMax'] = this.precioMax()!;
    if (this.q().trim()) queryParams['q'] = this.q().trim();
    if (!this.soloDisponibles()) queryParams['soloDisponibles'] = 'false';
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  onCiudadChange(value: string): void {
    this.ciudadId.set(value === 'todas' ? null : Number(value));
    this.fetchCuartos();
  }

  onTipoChange(value: string): void {
    this.tipo.set(value === 'todos' ? null : value);
    this.fetchCuartos();
  }

  onPrecioInput(value: string): void {
    this.precioMax.set(Number(value));
    this.searchTrigger$.next();
  }

  onQInput(value: string): void {
    this.q.set(value);
    this.searchTrigger$.next();
  }

  onSoloDisponiblesChange(checked: boolean): void {
    this.soloDisponibles.set(checked);
    this.fetchCuartos();
  }

  selectCiudadChip(id: number | null): void {
    this.ciudadId.set(id);
    this.fetchCuartos();
  }

  clearFilters(): void {
    this.ciudadId.set(null);
    this.tipo.set(null);
    this.precioMax.set(this.filtros()?.precioMaximo ?? null);
    this.q.set('');
    this.soloDisponibles.set(true);
    this.fetchCuartos();
  }

  visibleServicios(c: Cuarto): string[] {
    return c.servicios.slice(0, 3);
  }

  extraServicios(c: Cuarto): number {
    return Math.max(0, c.servicios.length - 3);
  }

  /** Tono del degradado cuando el cuarto no tiene fotos. */
  photoHue(c: Cuarto): number {
    return (c.id * 47) % 360;
  }

  whatsappLink(c: Cuarto): string | null {
    if (!c.telefonoContacto) return null;
    const telefono = c.telefonoContacto.replace(/[\s-]/g, '');
    const mensaje = `Hola, me interesa ${c.numero} en ${c.propiedadNombre}`;
    return `https://wa.me/51${telefono}?text=${encodeURIComponent(mensaje)}`;
  }

  shareCatalog(): void {
    this.copyToClipboard(`${window.location.origin}/catalogo`, 'Enlace del catálogo copiado.');
  }

  copyLink(): void {
    this.copyToClipboard(window.location.href, 'Enlace copiado con los filtros actuales.');
  }

  shareCuarto(c: Cuarto): void {
    this.copyToClipboard(`${window.location.origin}/catalogo/${c.id}`, `Enlace de ${c.numero} copiado.`);
  }

  private copyToClipboard(text: string, successMessage: string): void {
    navigator.clipboard
      ?.writeText(text)
      .then(() => this.toast.success(successMessage))
      .catch(() => this.toast.error('No se pudo copiar el enlace.'));
  }
}

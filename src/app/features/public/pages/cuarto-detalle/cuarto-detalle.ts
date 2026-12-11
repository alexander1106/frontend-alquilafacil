import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TemaCatalogo } from '../../../../core/services/tema-catalogo';
import { CatalogoEncabezado } from '../../components/catalogo-encabezado/catalogo-encabezado';
import { Component, HostListener, signal, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CuartosService } from '../../../../core/services/cuartos.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Cuarto, estadoCuartoLabel } from '../../../../core/models/cuarto.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { fotoUrl } from '../../../../core/utils/foto-url';
import { formatMoney } from '../../../../core/utils/format';

@Component({
  selector: 'app-cuarto-detalle',
  standalone: true,
  imports: [RouterLink, CatalogoEncabezado],
  host: { '[class.claro]': 'tema.claro()' },
  templateUrl: './cuarto-detalle.html',
  styleUrls: ['./cuarto-detalle.css', './cuarto-detalle.extra.css'],
})
export class CuartoDetalle {
  readonly tema = inject(TemaCatalogo);
  readonly fotoUrl = fotoUrl;
  readonly formatMoney = formatMoney;
  readonly estadoLabel = estadoCuartoLabel;
  readonly currentYear = new Date().getFullYear();

  cuarto = signal<Cuarto | null>(null);
  loading = signal(true);
  notFound = signal(false);
  loadError = signal<string | null>(null);
  activePhoto = signal(0);

  ampliada = signal(false);
  parecidos = signal<Cuarto[]>([]);

  private id = 0;

  constructor(route: ActivatedRoute, private readonly cuartosService: CuartosService, private readonly toast: ToastService) {
    // Al pasar a un cuarto parecido Angular reutiliza esta pantalla: se escucha el id.
    route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.id = Number(params.get('id'));
      this.ampliada.set(false);
      this.parecidos.set([]);
      window.scrollTo(0, 0);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.notFound.set(false);
    this.loadError.set(null);
    this.cuartosService.getById(this.id).subscribe({
      next: (res) => {
        this.cuarto.set(res.data);
        this.activePhoto.set(0);
        this.loading.set(false);
        this.cargarParecidos(res.data!);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        if (err.status === 404) {
          this.notFound.set(true);
        } else {
          this.loadError.set(apiErrorMessage(err, 'No se pudo cargar esta habitación. Intenta nuevamente.'));
        }
      },
    });
  }

  selectPhoto(index: number): void {
    this.activePhoto.set(index);
  }

  /** Pasa a la foto anterior o siguiente, dando la vuelta en los extremos. */
  mover(paso: number): void {
    const total = this.cuarto()?.fotos.length ?? 0;
    if (total > 1) {
      this.activePhoto.set((this.activePhoto() + paso + total) % total);
    }
  }

  ampliar(abrir: boolean): void {
    this.ampliada.set(abrir);
  }

  @HostListener('window:keydown', ['$event'])
  alPulsar(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') this.ampliar(false);
    if (evento.key === 'ArrowLeft') this.mover(-1);
    if (evento.key === 'ArrowRight') this.mover(1);
  }

  /** Hasta tres cuartos disponibles, primero los de la misma ciudad. */
  private cargarParecidos(actual: Cuarto): void {
    this.cuartosService.getAll({ soloDisponibles: true }).subscribe({
      next: (res) => {
        const cercania = (c: Cuarto) => (c.ciudadNombre === actual.ciudadNombre ? 0 : 1);
        this.parecidos.set(
          (res.data ?? [])
            .filter((c) => c.id !== actual.id)
            .sort((a, b) => cercania(a) - cercania(b))
            .slice(0, 3),
        );
      },
      // Es un complemento: si falla, la ficha se muestra igual.
      error: () => this.parecidos.set([]),
    });
  }

  whatsappLink(c: Cuarto): string | null {
    if (!c.telefonoContacto) return null;
    const telefono = c.telefonoContacto.replace(/[\s-]/g, '');
    const mensaje = `Hola, me interesa ${c.numero} en ${c.propiedadNombre}`;
    return `https://wa.me/51${telefono}?text=${encodeURIComponent(mensaje)}`;
  }

  photoHue(c: Cuarto): number {
    return (c.id * 47) % 360;
  }

  share(): void {
    navigator.clipboard
      ?.writeText(window.location.href)
      .then(() => this.toast.success('Enlace copiado al portapapeles.'))
      .catch(() => this.toast.error('No se pudo copiar el enlace.'));
  }
}

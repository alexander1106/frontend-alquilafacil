import { TemaCatalogo } from '../../../../core/services/tema-catalogo';
import { BotonTema } from '../../components/boton-tema/boton-tema';
import { Component, signal, inject } from '@angular/core';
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
  imports: [RouterLink, BotonTema],
  host: { '[class.claro]': 'tema.claro()' },
  templateUrl: './cuarto-detalle.html',
  styleUrl: './cuarto-detalle.css',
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

  private readonly id: number;

  constructor(route: ActivatedRoute, private readonly cuartosService: CuartosService, private readonly toast: ToastService) {
    this.id = Number(route.snapshot.paramMap.get('id'));
    this.load();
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

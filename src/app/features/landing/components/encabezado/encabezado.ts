import { Component, HostListener, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Barra superior de la portada: se mantiene visible al bajar y gana sombra. */
@Component({
  selector: 'app-encabezado',
  imports: [RouterLink],
  templateUrl: './encabezado.html',
  styleUrl: './encabezado.css',
})
export class Encabezado {
  readonly ingresar = output<void>();
  readonly probar = output<void>();

  readonly desplazado = signal(false);

  @HostListener('window:scroll')
  alDesplazar(): void {
    this.desplazado.set(window.scrollY > 12);
  }

  /** Desplaza hasta la sección sin cambiar la URL. */
  irA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

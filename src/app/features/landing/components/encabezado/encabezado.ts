import { Component, HostListener, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Enlace {
  id: string;
  texto: string;
}

/** Barra superior de la portada: transparente arriba y de cristal al bajar. */
@Component({
  selector: 'app-encabezado',
  imports: [RouterLink],
  templateUrl: './encabezado.html',
  styleUrl: './encabezado.css',
})
export class Encabezado {
  readonly ingresar = output<void>();

  readonly enlaces: Enlace[] = [
    { id: 'como-funciona', texto: 'Cómo funciona' },
    { id: 'calculadora', texto: 'Calculadora' },
    { id: 'precios', texto: 'Precios' },
  ];

  readonly desplazado = signal(false);
  /** Sección que se está viendo, para marcar su enlace. */
  readonly actual = signal<string | null>(null);

  @HostListener('window:scroll')
  alDesplazar(): void {
    this.desplazado.set(window.scrollY > 12);

    let visible: string | null = null;
    for (const { id } of this.enlaces) {
      const arriba = document.getElementById(id)?.getBoundingClientRect().top;
      if (arriba != null && arriba <= window.innerHeight * 0.35) {
        visible = id;
      }
    }
    this.actual.set(visible);
  }

  /** Desplaza hasta la sección sin cambiar la URL. */
  irA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BotonTema } from '../boton-tema/boton-tema';

/** Barra flotante de las páginas públicas del catálogo, a juego con la de la portada. */
@Component({
  selector: 'app-catalogo-encabezado',
  imports: [RouterLink, BotonTema],
  templateUrl: './catalogo-encabezado.html',
  styleUrl: './catalogo-encabezado.css',
})
export class CatalogoEncabezado {
  /** Muestra el botón para compartir el catálogo. */
  readonly conCompartir = input(false);
  readonly compartir = output<void>();
}

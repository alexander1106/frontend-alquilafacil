import { Component } from '@angular/core';

/** Ilustración animada del panel para la portada. Son cifras de ejemplo, no datos reales. */
@Component({
  selector: 'app-vista-previa',
  templateUrl: './vista-previa.html',
  styleUrl: './vista-previa.css',
})
export class VistaPrevia {
  readonly barras = [38, 52, 47, 66, 74, 92];
  readonly meses = ['Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
}

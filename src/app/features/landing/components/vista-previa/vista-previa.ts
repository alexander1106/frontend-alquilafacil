import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';

/** Ilustración animada del panel para la portada. Son cifras de ejemplo, no datos reales. */
@Component({
  selector: 'app-vista-previa',
  templateUrl: './vista-previa.html',
  styleUrl: './vista-previa.css',
})
export class VistaPrevia implements OnInit {
  /** Avance de 0 a 1 de las cifras que suben al abrir la portada. */
  private readonly avance = signal(0);
  private readonly destroyRef = inject(DestroyRef);

  readonly barras = [38, 52, 47, 66, 74, 92];
  readonly meses = ['Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];

  cobrado(): string {
    return Math.round(2480 * this.avance()).toLocaleString('en-US');
  }

  ocupacion(): number {
    return Math.round(83 * this.avance());
  }

  ngOnInit(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.avance.set(1);
      return;
    }
    let cuadro = 0;
    let inicio: number | null = null;
    const paso = (ahora: number) => {
      inicio ??= ahora;
      const t = Math.min((ahora - inicio) / 1600, 1);
      this.avance.set(1 - (1 - t) ** 3);
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(cuadro));
  }
}

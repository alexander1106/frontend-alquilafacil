import { Injectable, signal } from '@angular/core';

const CLAVE = 'af_tema_catalogo';

/** Tema claro u oscuro del catálogo público; se recuerda en el navegador. */
@Injectable({ providedIn: 'root' })
export class TemaCatalogo {
  readonly claro = signal(this.leer() === 'claro');

  alternar(): void {
    this.claro.update((v) => !v);
    try {
      localStorage.setItem(CLAVE, this.claro() ? 'claro' : 'oscuro');
    } catch {
      // Sin almacenamiento (modo privado): el tema dura lo que dure la visita.
    }
  }

  private leer(): string | null {
    try {
      return localStorage.getItem(CLAVE);
    } catch {
      return null;
    }
  }
}

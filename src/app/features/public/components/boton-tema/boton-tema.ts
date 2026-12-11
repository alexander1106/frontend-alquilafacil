import { Component, inject } from '@angular/core';
import { TemaCatalogo } from '../../../../core/services/tema-catalogo';

@Component({
  selector: 'app-boton-tema',
  template: `
    <button
      type="button"
      (click)="tema.alternar()"
      [attr.aria-label]="tema.claro() ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'"
      [title]="tema.claro() ? 'Modo oscuro' : 'Modo claro'"
    >
      @if (tema.claro()) {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
      } @else {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      }
    </button>
  `,
  styles: `
    button {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid var(--color-border);
      background: transparent;
      color: inherit;
      cursor: pointer;
      transition: background 0.2s ease;
    }
    button:hover {
      background: rgba(var(--tinta), 0.08);
    }
    svg {
      width: 18px;
      height: 18px;
    }
  `,
})
export class BotonTema {
  readonly tema = inject(TemaCatalogo);
}

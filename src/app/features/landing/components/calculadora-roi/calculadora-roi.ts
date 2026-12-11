import { Component, computed, output, signal } from '@angular/core';

/** Estimación de lo que un propietario podría recuperar al ordenar sus cobros. */
@Component({
  selector: 'app-calculadora-roi',
  templateUrl: './calculadora-roi.html',
  styleUrl: './calculadora-roi.css',
})
export class CalculadoraRoi {
  readonly probar = output<void>();

  readonly habitaciones = signal(10);
  readonly alquiler = signal(450);
  readonly horas = signal(15);

  readonly controles = [
    { id: 'roi-habitaciones', texto: '¿Cuántas habitaciones tienes?', valor: this.habitaciones, min: 1, max: 50, paso: 1 },
    { id: 'roi-alquiler', texto: 'Alquiler promedio por habitación', valor: this.alquiler, min: 100, max: 2000, paso: 10 },
    { id: 'roi-horas', texto: 'Horas que pasas cobrando al mes', valor: this.horas, min: 1, max: 40, paso: 1 },
  ];

  readonly dineroRecuperado = computed(() =>
    Math.round(this.habitaciones() * this.alquiler() * 12 * 0.12),
  );
  readonly horasLibres = computed(() => Math.round(this.horas() * 0.8));
  readonly diasLibres = computed(() => Math.round((this.horasLibres() * 12) / 8));
  readonly valorTiempo = computed(() => this.horasLibres() * 12 * 25);
  readonly total = computed(() => this.dineroRecuperado() + this.valorTiempo());

  /** Parte del total que viene de la renta recuperada, para la barra del resumen. */
  readonly porcentajeDinero = computed(() => (this.dineroRecuperado() / this.total()) * 100);

  soles(valor: number): string {
    return 'S/ ' + valor.toLocaleString('es-PE');
  }

  etiqueta(id: string, valor: number): string {
    if (id === 'roi-alquiler') return this.soles(valor);
    return id === 'roi-horas' ? `${valor} h` : `${valor}`;
  }
}

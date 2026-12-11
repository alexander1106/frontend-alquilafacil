import { Component } from '@angular/core';

/** Cinta de funciones y pasos para empezar, en la portada. */
@Component({
  selector: 'app-como-funciona',
  templateUrl: './como-funciona.html',
  styleUrl: './como-funciona.css',
})
export class ComoFunciona {
  readonly funciones = [
    'Cobros del mes automáticos',
    'Recordatorios por correo',
    'Contratos para imprimir',
    'Control de gastos',
    'Tickets de mantenimiento',
    'Reportes de ingresos',
    'Catálogo público con fotos',
    'Avisos de contratos por vencer',
  ];

  readonly pasos = [
    { titulo: 'Registra tus cuartos', texto: 'Agrega tu propiedad, sus habitaciones, precios y fotos.' },
    { titulo: 'Suma a tus inquilinos', texto: 'Cada uno con su día de pago y su contrato listo para imprimir.' },
    { titulo: 'Cobra sin perseguir', texto: 'El pago del mes se genera solo y ves al instante quién debe.' },
  ];
}

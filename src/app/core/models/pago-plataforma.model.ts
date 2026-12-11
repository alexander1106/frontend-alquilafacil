import { MetodoPago, PagoEstado } from './pago.model';

/** Cobro mensual de la suscripción de un propietario a la plataforma (solo SUPERADMIN). */
export interface PagoPlataforma {
  id: number;
  propietarioId: number;
  propietarioNombre: string;
  planNombre: string | null;
  /** Siempre el día 1 del mes que se cobra, "AAAA-MM-DD". */
  periodo: string;
  monto: number;
  fechaVencimiento: string;
  fechaPago: string | null;
  metodo: MetodoPago | null;
  estado: PagoEstado;
  /** PENDIENTE y ya pasó la fecha de vencimiento. */
  vencido: boolean;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Sirve para crear y editar. monto null = el precio mensual del plan del propietario; fechaVencimiento null = día 5. */
export interface PagoPlataformaRequest {
  propietarioId: number;
  periodo: string;
  monto: number | null;
  fechaVencimiento: string | null;
  estado: PagoEstado;
  fechaPago: string | null;
  metodo: MetodoPago | null;
  notas: string | null;
}

export interface PagoPlataformaFiltros {
  propietarioId?: number;
  estado?: PagoEstado;
}

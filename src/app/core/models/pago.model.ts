export type PagoEstado = 'PENDIENTE' | 'PAGADO';
export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'YAPE' | 'PLIN';

export const METODOS_PAGO: { value: MetodoPago; label: string }[] = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'YAPE', label: 'Yape' },
  { value: 'PLIN', label: 'Plin' },
];

export const ESTADOS_PAGO: { value: PagoEstado; label: string }[] = [
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'PAGADO', label: 'Pagado' },
];

export function metodoLabel(m: MetodoPago | null): string {
  return METODOS_PAGO.find((x) => x.value === m)?.label ?? '';
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** "2026-11-01" -> "Noviembre 2026" (sin pasar por Date para evitar desfases de zona horaria). */
export function periodoLabel(iso: string): string {
  const [y, m] = iso.slice(0, 10).split('-');
  return `${MESES[Number(m) - 1] ?? m} ${y}`;
}

export interface Pago {
  id: number;
  inquilinoId: number;
  inquilinoNombre: string;
  habitacionId: number;
  habitacionNumero: string;
  propiedadId: number;
  propiedadNombre: string;
  /** Siempre el día 1 del mes que se cobra, "AAAA-MM-DD". */
  periodo: string;
  monto: number;
  /** "AAAA-MM-DD" */
  fechaVencimiento: string;
  /** Solo con estado PAGADO. */
  fechaPago: string | null;
  metodo: MetodoPago | null;
  estado: PagoEstado;
  /** PENDIENTE y ya pasó la fecha de vencimiento. */
  vencido: boolean;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Sirve para crear y editar. fechaVencimiento null = el backend la calcula con el día de pago del inquilino. */
export interface PagoRequest {
  inquilinoId: number;
  periodo: string;
  monto: number;
  fechaVencimiento: string | null;
  estado: PagoEstado;
  fechaPago: string | null;
  metodo: MetodoPago | null;
  notas: string | null;
}

export interface PagoFiltros {
  propiedadId?: number;
  inquilinoId?: number;
  estado?: PagoEstado;
}

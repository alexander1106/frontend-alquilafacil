export type PlazoContrato = 'TRES_MESES' | 'SEIS_MESES' | 'UN_ANIO' | 'PERSONALIZADO';
export type EstadoContrato = 'ACTIVO' | 'FINALIZADO' | 'RESCINDIDO';

/** Plazos del contrato; "meses" es null en el personalizado (la fecha de término la elige el usuario). */
export const PLAZOS_CONTRATO: ReadonlyArray<{ value: PlazoContrato; label: string; meses: number | null }> = [
  { value: 'TRES_MESES', label: '3 Meses', meses: 3 },
  { value: 'SEIS_MESES', label: '6 Meses', meses: 6 },
  { value: 'UN_ANIO', label: '1 Año', meses: 12 },
  { value: 'PERSONALIZADO', label: 'Personalizado', meses: null },
];

/** Objeto "contrato" anidado en POST /api/inquilinos. Todas las fechas "AAAA-MM-DD". */
export interface ContratoRequest {
  plazo: PlazoContrato;
  fechaInicio: string;
  /** Solo se envía con plazo PERSONALIZADO; en los demás casos el backend la calcula. */
  fechaFin?: string;
  rentaMensual: number;
  /** 0 si no aplica. */
  depositoGarantia: number;
  clausulaAllanamientoFuturo: boolean;
  clausulaServiciosBasicos: boolean;
  clausulaProhibicionSubarriendo: boolean;
  clausulaNormasConvivencia: boolean;
  condicionesAdicionales: string | null;
}

/**
 * Contrato devuelto por la API (p. ej. Inquilino.contratoActivo). Solo id, plazo, fechas y estado
 * están confirmados por el contrato de la API; el resto se marca opcional hasta verlo en una respuesta real.
 */
export interface Contrato {
  id: number;
  plazo: PlazoContrato;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoContrato;
  rentaMensual?: number;
  depositoGarantia?: number;
  clausulaAllanamientoFuturo?: boolean;
  clausulaServiciosBasicos?: boolean;
  clausulaProhibicionSubarriendo?: boolean;
  clausulaNormasConvivencia?: boolean;
  condicionesAdicionales?: string | null;
  /** Presentes cuando el contrato viene de GET /api/contratos. */
  inquilinoId?: number;
  inquilinoNombre?: string;
  habitacionId?: number;
  habitacionNumero?: string;
  propiedadId?: number;
  propiedadNombre?: string;
  fechaFinalizacion?: string | null;
}

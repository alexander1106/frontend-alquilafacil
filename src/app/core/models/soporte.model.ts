export type SoportePrioridad = 'BAJA' | 'MEDIA' | 'ALTA';
export type SoporteEstado = 'ABIERTO' | 'RESUELTO';

export const PRIORIDADES_SOPORTE: { value: SoportePrioridad; label: string }[] = [
  { value: 'BAJA', label: 'Baja' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'ALTA', label: 'Alta' },
];

export function prioridadSoporteLabel(p: SoportePrioridad): string {
  return PRIORIDADES_SOPORTE.find((x) => x.value === p)?.label ?? p;
}

/** Consulta de un propietario a la plataforma. */
export interface SoporteTicket {
  id: number;
  propietarioId: number;
  propietarioNombre: string;
  asunto: string;
  mensaje: string;
  prioridad: SoportePrioridad;
  estado: SoporteEstado;
  respuesta: string | null;
  respondidoEn: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Lo que envía un propietario al abrir una consulta. */
export interface SoporteRequest {
  asunto: string;
  mensaje: string;
  prioridad: SoportePrioridad;
}

/** Lo que envía el SUPERADMIN al atender; los campos en null no cambian. */
export interface SoporteRespuestaRequest {
  respuesta: string | null;
  estado: SoporteEstado | null;
}

export type TicketPrioridad = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type TicketEstado = 'ABIERTO' | 'EN_PROCESO' | 'RESUELTO' | 'CANCELADO';

export const PRIORIDADES_TICKET: { value: TicketPrioridad; label: string }[] = [
  { value: 'BAJA', label: 'Baja' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'ALTA', label: 'Alta' },
  { value: 'URGENTE', label: 'Urgente' },
];

export const ESTADOS_TICKET: { value: TicketEstado; label: string }[] = [
  { value: 'ABIERTO', label: 'Abierto' },
  { value: 'EN_PROCESO', label: 'En proceso' },
  { value: 'RESUELTO', label: 'Resuelto' },
  { value: 'CANCELADO', label: 'Cancelado' },
];

export function prioridadLabel(p: TicketPrioridad): string {
  return PRIORIDADES_TICKET.find((x) => x.value === p)?.label ?? p;
}

export function estadoTicketLabel(e: TicketEstado): string {
  return ESTADOS_TICKET.find((x) => x.value === e)?.label ?? e;
}

export interface Ticket {
  id: number;
  propiedadId: number;
  propiedadNombre: string;
  habitacionId: number;
  habitacionNumero: string;
  problema: string;
  prioridad: TicketPrioridad;
  estado: TicketEstado;
  detalles: string | null;
  /** Solo se llena cuando estado = RESUELTO; se borra si se reabre. */
  resueltoEn: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Un ticket nuevo siempre nace ABIERTO: nunca se envía "estado" en el alta. */
export interface TicketCreateRequest {
  propiedadId: number;
  habitacionId: number;
  problema: string;
  prioridad: TicketPrioridad | null;
  detalles: string | null;
}

/** Los campos en null conservan el valor actual del ticket; "problema" es siempre obligatorio. */
export interface TicketUpdateRequest {
  propiedadId: number | null;
  habitacionId: number | null;
  problema: string;
  prioridad: TicketPrioridad | null;
  estado: TicketEstado | null;
  detalles: string | null;
}

export interface TicketFiltros {
  propiedadId?: number;
  habitacionId?: number;
  estado?: TicketEstado;
  prioridad?: TicketPrioridad;
}

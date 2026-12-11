export type NotificacionTipo = 'pago' | 'contrato' | 'mantenimiento';
export type NotificacionNivel = 'critico' | 'aviso';

export const NOTIFICACION_TIPO_LABEL: Record<NotificacionTipo, string> = {
  pago: 'Pagos',
  contrato: 'Contratos',
  mantenimiento: 'Mantenimiento',
};

/** Aviso calculado con los datos del propietario (no se guarda en el servidor). */
export interface Notificacion {
  /** Estable entre recargas (ej. "pago-12"), sirve para recordar cuáles ya se leyeron. */
  id: string;
  tipo: NotificacionTipo;
  nivel: NotificacionNivel;
  titulo: string;
  detalle: string;
  /** Pantalla a la que lleva al abrirla. */
  ruta: string;
  leida: boolean;
}

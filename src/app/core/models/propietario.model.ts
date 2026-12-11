export type EstadoCuenta = 'activo' | 'inactivo';
export type EstadoPagoPlan = 'AL_DIA' | 'VENCIDO' | 'EN_PRUEBA';

export interface PropietarioRequest {
  nombre: string;
  usuario: string;
  email: string;
  /** Opcional en PUT: si va vacío/null, no se cambia la contraseña actual. */
  password?: string | null;
  telefono: string;
  ciudadId: number;
  planId: number;
  estadoCuenta?: EstadoCuenta;
  estadoPagoPlan?: EstadoPagoPlan;
}

export interface PropietarioResponse {
  id: number;
  nombre: string;
  usuario: string;
  email: string;
  telefono: string;
  ciudadId: number;
  ciudadNombre: string;
  planId: number;
  planNombre: string;
  estadoCuenta: EstadoCuenta;
  estadoPagoPlan: EstadoPagoPlan;
  fechaRegistro: string;
}

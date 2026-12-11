export type UserRole = 'SUPERADMIN' | 'ADMINISTRADOR';

export interface LoginRequest {
  usuario: string;
  password: string;
}

/** Datos de la cuenta con los límites de su plan (null = sin límite / no aplica). */
export interface Cuenta {
  id: number;
  usuario: string;
  nombre: string;
  rol: UserRole;
  email?: string | null;
  telefono?: string | null;
  ciudadNombre?: string | null;
  planId: number | null;
  planNombre: string | null;
  /** Límite de propiedades del plan (null = sin límite). */
  propiedadesPermitidas: number | null;
  /** Valor del plan tal cual (999 = ilimitadas), informativo. */
  propiedadesLimitePlan: number | null;
  propiedadesActuales: number | null;
  propiedadesDisponibles: number | null;
  puedeAgregarPropiedad: boolean;
  /** 999 = ilimitados. */
  cuartosPermitidos: number | null;
  /** Habitaciones registradas y disponibles (null = sin límite). */
  cuartosActuales: number | null;
  cuartosDisponibles: number | null;
  puedeAgregarHabitacion: boolean;
  estadoPagoPlan: string | null;
}

export interface LoginData {
  token: string;
  tipo: string;
  usuario: string;
  rol: UserRole;
  expiraEnMs: number;
  cuenta?: Cuenta | null;
}

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message: string;
  data: T;
  timestamp: string;
}

export interface Session {
  token: string;
  usuario: string;
  rol: UserRole;
  expiresAt: number;
}

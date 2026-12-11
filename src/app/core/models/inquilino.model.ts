import { Contrato, ContratoRequest } from './contrato.model';

export type EstadoInquilino = 'ACTIVO' | 'RETIRADO';

export interface Inquilino {
  id: number;
  nombre: string;
  /** DNI (8 dígitos) o Carné de Extranjería (8 a 12 alfanuméricos). Siempre texto: como número pierde los ceros a la izquierda. */
  dni: string;
  telefono: string;
  email: string | null;
  propiedadId: number;
  propiedadNombre: string;
  habitacionId: number;
  habitacionNumero: string;
  /** "AAAA-MM-DD" */
  fechaIngreso: string;
  diaPago: number;
  estado: EstadoInquilino;
  /** "AAAA-MM-DD" o null */
  fechaSalida: string | null;
  createdAt: string;
  updatedAt: string;
  /** Contrato recién creado con el inquilino (POST) o el vigente; null si no tiene. */
  contratoActivo?: Contrato | null;
}

/** POST y PUT llevan todos los campos (sin id ni estado). dni y telefono SIEMPRE como string. */
export interface InquilinoRequest {
  nombre: string;
  dni: string;
  telefono: string;
  email: string | null;
  propiedadId: number;
  habitacionId: number;
  fechaIngreso: string;
  diaPago: number;
  /** Solo en POST. Si no se quiere contrato se omite el campo. */
  contrato?: ContratoRequest;
}

export interface InquilinoFiltros {
  propiedadId?: number;
  habitacionId?: number;
  estado?: EstadoInquilino;
}

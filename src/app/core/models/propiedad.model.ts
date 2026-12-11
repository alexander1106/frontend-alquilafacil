import { Ciudad } from './ciudad.model';

export interface PropiedadRequest {
  nombre: string;
  direccion: string;
  ciudadId: number;
  /** Solo importa si quien llama es SUPERADMIN; el backend lo ignora para ADMINISTRADOR. */
  propietarioId?: number;
  numeroPisos: number;
}

export interface PropiedadPropietario {
  id: number;
  nombre: string;
  usuario: string;
  email: string;
  telefono: string;
  [key: string]: unknown;
}

export interface Propiedad {
  id: number;
  nombre: string;
  direccion: string;
  numeroPisos: number;
  ciudad: Ciudad;
  propietario: PropiedadPropietario;
}

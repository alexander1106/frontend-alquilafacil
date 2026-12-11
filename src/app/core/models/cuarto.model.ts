export type EstadoCuarto = 'DISPONIBLE' | 'OCUPADA' | 'RESERVADA' | 'MANTENIMIENTO';

export function estadoCuartoLabel(estado: EstadoCuarto): string {
  switch (estado) {
    case 'DISPONIBLE':
      return 'Disponible';
    case 'OCUPADA':
      return 'Ocupada';
    case 'RESERVADA':
      return 'Reservada';
    case 'MANTENIMIENTO':
      return 'Mantenimiento';
  }
}

/** Vista pública y limitada de una habitación: sin dirección exacta ni datos del propietario. */
export interface Cuarto {
  id: number;
  propiedadNombre: string;
  ciudadNombre: string;
  numero: string;
  tipo: string;
  piso: number;
  precioMensual: number;
  garantia: number | null;
  estado: EstadoCuarto;
  telefonoContacto: string | null;
  descripcion: string | null;
  /** fotos[0], o null si el cuarto no tiene fotos. */
  portada: string | null;
  fotos: string[];
  servicios: string[];
  createdAt: string;
}

export interface CuartoFiltroCiudad {
  id: number;
  nombre: string;
  cantidad: number;
}

export interface CuartoFiltroTipo {
  tipo: string;
  cantidad: number;
}

export interface CuartosFiltros {
  ciudades: CuartoFiltroCiudad[];
  tipos: CuartoFiltroTipo[];
  precioMinimo: number;
  precioMaximo: number;
  /** Total de cuartos en estado DISPONIBLE. */
  total: number;
}

/** Todos los campos son opcionales; se combinan con AND en el backend. */
export interface CuartosQuery {
  ciudadId?: number;
  tipo?: string;
  precioMax?: number;
  q?: string;
  soloDisponibles?: boolean;
}

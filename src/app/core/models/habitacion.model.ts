export type EstadoHabitacion = 'DISPONIBLE' | 'OCUPADA' | 'RESERVADA' | 'MANTENIMIENTO';

export const ESTADOS_HABITACION: { value: EstadoHabitacion; label: string }[] = [
  { value: 'DISPONIBLE', label: 'Disponible' },
  { value: 'OCUPADA', label: 'Ocupada' },
  { value: 'RESERVADA', label: 'Reservada' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento' },
];

export function estadoHabitacionLabel(estado: EstadoHabitacion): string {
  return ESTADOS_HABITACION.find((e) => e.value === estado)?.label ?? estado;
}

export const TIPOS_HABITACION = ['Individual', 'Doble', 'Suite', 'Departamento', 'Estudio'];

export const SERVICIOS_SUGERIDOS = [
  'Baño Propio',
  'WiFi Alta Velocidad',
  'Agua Caliente',
  'Amoblado',
  'Cocina',
  'Escritorio',
  'Closet',
  'Balcón a la Calle',
  'Ventilación Natural',
  'TV Cable',
  'Lavandería',
  'Cochera',
  'Seguridad 24h',
];

export const MAX_FOTOS = 10;
export const MAX_SERVICIOS = 20;

export interface Habitacion {
  id: number;
  propiedadId: number;
  propiedadNombre: string;
  ciudadNombre: string | null;
  numero: string;
  tipo: string;
  piso: number;
  precioMensual: number;
  garantia: number | null;
  estado: EstadoHabitacion;
  telefonoContacto: string | null;
  descripcion: string | null;
  /** Es fotos[0], o null si no hay fotos. */
  portada: string | null;
  fotos: string[];
  servicios: string[];
  createdAt: string;
  updatedAt: string;
}

/** POST y PUT llevan siempre todos los campos (sin id, createdAt ni updatedAt). */
export interface HabitacionRequest {
  propiedadId: number;
  numero: string;
  tipo: string;
  piso: number;
  precioMensual: number;
  garantia: number | null;
  estado: EstadoHabitacion;
  telefonoContacto: string | null;
  descripcion: string | null;
  fotos: string[];
  servicios: string[];
}

export interface FotoUploadResponse {
  url: string;
}

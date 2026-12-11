export type GastoCategoria = 'LUZ' | 'AGUA' | 'INTERNET' | 'LIMPIEZA' | 'MANTENIMIENTO' | 'IMPUESTOS' | 'OTROS';

export const CATEGORIAS_GASTO: { value: GastoCategoria; label: string }[] = [
  { value: 'LUZ', label: 'Luz' },
  { value: 'AGUA', label: 'Agua' },
  { value: 'INTERNET', label: 'Internet' },
  { value: 'LIMPIEZA', label: 'Limpieza' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento' },
  { value: 'IMPUESTOS', label: 'Impuestos' },
  { value: 'OTROS', label: 'Otros' },
];

export function categoriaLabel(c: GastoCategoria): string {
  return CATEGORIAS_GASTO.find((x) => x.value === c)?.label ?? c;
}

export interface Gasto {
  id: number;
  propiedadId: number;
  propiedadNombre: string;
  categoria: GastoCategoria;
  descripcion: string;
  monto: number;
  /** "AAAA-MM-DD" */
  fecha: string;
  createdAt: string;
  updatedAt: string;
}

/** Sirve para crear y editar. */
export interface GastoRequest {
  propiedadId: number;
  categoria: GastoCategoria;
  descripcion: string;
  monto: number;
  fecha: string;
}

export interface GastoFiltros {
  propiedadId?: number;
  categoria?: GastoCategoria;
}

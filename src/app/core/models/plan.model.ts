export const CUARTOS_ILIMITADOS = 999;
/** 999 = ilimitado, tanto para propiedades como para cuartos. */
export const LIMITE_ILIMITADO = 999;

/** "Ilimitadas" o el número (para tarjetas y listados). */
export function limiteTexto(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n >= LIMITE_ILIMITADO ? 'Ilimitadas' : String(n);
}

export function propiedadesTexto(n: number): string {
  return n >= LIMITE_ILIMITADO ? 'propiedades ilimitadas' : `${n} ${n === 1 ? 'propiedad' : 'propiedades'}`;
}

export function cuartosTexto(n: number): string {
  return n >= LIMITE_ILIMITADO ? 'cuartos ilimitados' : `${n} ${n === 1 ? 'cuarto' : 'cuartos'}`;
}

/** Ej.: "Gratis (S/ 0 / mes) · 1 propiedad · 4 cuartos" */
export function planOptionLabel(plan: Plan): string {
  return `${plan.nombre} (S/ ${plan.precioMensual} / mes) · ${propiedadesTexto(plan.propiedadesLimite)} · ${cuartosTexto(plan.cuartosLimite)}`;
}

export interface Plan {
  id: number;
  nombre: string;
  precioMensual: number;
  /** 999 = ilimitadas. */
  propiedadesLimite: number;
  cuartosLimite: number;
  descripcion: string | null;
  destacado: boolean;
  beneficios: string[];
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlanRequest {
  nombre: string;
  precioMensual: number;
  propiedadesLimite: number;
  cuartosLimite: number;
  descripcion?: string | null;
  destacado: boolean;
  beneficios: string[];
  activo: boolean;
}

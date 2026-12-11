export interface Ciudad {
  id: number;
  nombre: string;
  /** En registros antiguos puede venir null. */
  departamento: string | null;
  notas: string | null;
  activo: boolean;
  destacado: boolean;
  createdAt: string;
  updatedAt: string;
}

/** POST y PUT llevan siempre todos los campos (sin id, createdAt ni updatedAt). */
export interface CiudadRequest {
  nombre: string;
  departamento: string;
  notas: string | null;
  activo: boolean;
  destacado: boolean;
}

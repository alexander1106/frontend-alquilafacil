import { environment } from '../../../environments/environment';

/**
 * Fotos subidas al servidor vienen como "/uploads/..." (se antepone la URL base del backend);
 * las que empiezan con http(s) se usan tal cual. /uploads/** es público (no necesita token).
 */
export function fotoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith('/') ? `${environment.baseUrl}${url}` : url;
}

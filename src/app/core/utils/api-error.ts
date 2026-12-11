import { HttpErrorResponse } from '@angular/common/http';

export function isNetworkError(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 0;
}

/** Prioriza el "message" del backend; los 401/403 pueden venir con body vacío, así que hay fallback por código. */
export function apiErrorMessage(err: unknown, fallback = 'Ocurrió un error al comunicarse con el servidor.'): string {
  if (err instanceof HttpErrorResponse) {
    // En 5xx el body no es confiable: no mostrar textos técnicos del servidor.
    if (err.status >= 500) return 'Ocurrió un error en el servidor, intenta nuevamente.';

    const body = err.error as { message?: string } | null;
    if (body && typeof body === 'object' && body.message) return body.message;

    switch (err.status) {
      case 0:
        return 'No se pudo conectar con el servidor. Verifica tu conexión.';
      case 401:
        return 'Tu sesión venció. Inicia sesión nuevamente.';
      case 403:
        return 'No tienes permisos para realizar esta acción.';
      case 404:
        return 'El recurso solicitado no existe.';
      case 409:
        return 'La operación entra en conflicto con datos existentes.';
    }
  }
  return fallback;
}

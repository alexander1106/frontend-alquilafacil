/**
 * Producción: rutas relativas. El frontend se sirve con nginx, que reenvía /api/ y /uploads/ al backend
 * (ver nginx.conf), así el navegador solo habla con un origen y no hace falta CORS.
 */
export const environment = {
  production: true,
  apiUrl: '/api',
  /** Vacío: las fotos se piden como /uploads/... al mismo origen. */
  baseUrl: ''
};

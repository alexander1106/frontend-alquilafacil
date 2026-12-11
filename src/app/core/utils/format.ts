const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

/** "AAAA-MM-DD..." -> "DD/MM/AAAA" (sin pasar por Date para evitar desfases de zona horaria). */
export function formatDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Días que faltan para la fecha "AAAA-MM-DD" (negativo si ya pasó), en hora local. */
export function diasHasta(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const hoy = new Date();
  const hoyLocal = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((new Date(y, m - 1, d).getTime() - hoyLocal.getTime()) / 86_400_000);
}

/** Moneda del proyecto: soles peruanos (ej. "S/ 29.99"). */
export function formatMoney(value: number): string {
  return money.format(value);
}

/** Últimos "n" meses ("AAAA-MM"), del más antiguo al actual, en hora local. */
export function ultimosMeses(n: number): string[] {
  const hoy = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

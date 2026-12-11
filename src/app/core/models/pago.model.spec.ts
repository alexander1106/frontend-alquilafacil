import { METODOS_PAGO, metodoLabel, periodoLabel } from './pago.model';

describe('pago.model', () => {
  it('periodoLabel writes the month in Spanish from an ISO date', () => {
    expect(periodoLabel('2026-11-01')).toBe('Noviembre 2026');
    expect(periodoLabel('2027-01-15')).toBe('Enero 2027');
    expect(periodoLabel('2026-12-01T00:00:00')).toBe('Diciembre 2026');
  });

  it('metodoLabel returns the readable name, or nothing when there is no method', () => {
    expect(metodoLabel('YAPE')).toBe('Yape');
    expect(metodoLabel('TRANSFERENCIA')).toBe('Transferencia');
    expect(metodoLabel(null)).toBe('');
  });

  it('offers the four payment methods the backend accepts', () => {
    expect(METODOS_PAGO.map((m) => m.value)).toEqual(['EFECTIVO', 'TRANSFERENCIA', 'YAPE', 'PLIN']);
  });
});

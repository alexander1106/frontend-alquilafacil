import { diasHasta, formatDate, formatMoney, ultimosMeses } from './format';

/** "AAAA-MM-DD" de hoy más/menos "dias", en hora local. */
function iso(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

describe('format utils', () => {
  describe('formatMoney', () => {
    it('uses soles with two decimals', () => {
      expect(formatMoney(29.99)).toMatch(/S\/\s?29\.99/);
      expect(formatMoney(1500)).toMatch(/S\/\s?1,500\.00/);
    });
  });

  describe('formatDate', () => {
    it('turns an ISO date into DD/MM/YYYY without timezone shifts', () => {
      expect(formatDate('2026-11-05')).toBe('05/11/2026');
      expect(formatDate('2026-11-05T23:59:59')).toBe('05/11/2026');
    });

    it('returns an empty string for null or empty', () => {
      expect(formatDate(null)).toBe('');
      expect(formatDate('')).toBe('');
    });
  });

  describe('diasHasta', () => {
    it('is 0 today, positive in the future and negative in the past', () => {
      expect(diasHasta(iso(0))).toBe(0);
      expect(diasHasta(iso(1))).toBe(1);
      expect(diasHasta(iso(30))).toBe(30);
      expect(diasHasta(iso(-1))).toBe(-1);
      expect(diasHasta(iso(-10))).toBe(-10);
    });

    it('ignores a time part', () => {
      expect(diasHasta(`${iso(2)}T23:59:59`)).toBe(2);
    });
  });

  describe('ultimosMeses', () => {
    it('returns n months in ascending order ending in the current one', () => {
      const meses = ultimosMeses(6);
      const hoy = new Date();
      const actual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

      expect(meses.length).toBe(6);
      expect(meses[5]).toBe(actual);
      expect([...meses].sort()).toEqual(meses);
      expect(new Set(meses).size).toBe(6);
    });

    it('crosses the year boundary correctly', () => {
      const meses = ultimosMeses(13);
      const anios = new Set(meses.map((m) => m.slice(0, 4)));

      expect(anios.size).toBeGreaterThanOrEqual(2);
      expect(meses.every((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m))).toBeTrue();
    });
  });
});

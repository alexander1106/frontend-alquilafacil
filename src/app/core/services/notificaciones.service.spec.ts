import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { NotificacionesService } from './notificaciones.service';

const LEIDAS_KEY = 'af_notif_leidas';
const PREFS_KEY = 'af_notif_prefs';

/** "AAAA-MM-DD" de hoy más/menos "dias", en hora local. */
function iso(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ok = (data: unknown[]) => ({ success: true, status: 200, message: '', timestamp: '', data });

describe('NotificacionesService', () => {
  let service: NotificacionesService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem(LEIDAS_KEY);
    localStorage.removeItem(PREFS_KEY);

    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(NotificacionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(LEIDAS_KEY);
    localStorage.removeItem(PREFS_KEY);
  });

  const pedido = (fin: string): TestRequest => http.expectOne((r) => r.url.endsWith(fin));

  /** Resuelve las tres consultas con un escenario típico. */
  function cargarEscenario(): void {
    service.refresh(true);

    pedido('/pagos').flush(
      ok([
        { id: 1, estado: 'PENDIENTE', vencido: true, inquilinoNombre: 'Ana', periodo: '2026-10-01', monto: 650, fechaVencimiento: iso(-10) },
        { id: 2, estado: 'PENDIENTE', vencido: false, inquilinoNombre: 'Luis', periodo: '2026-11-01', monto: 360, fechaVencimiento: iso(2) },
        { id: 3, estado: 'PENDIENTE', vencido: false, inquilinoNombre: 'Eva', periodo: '2026-11-01', monto: 400, fechaVencimiento: iso(20) },
      ])
    );

    pedido('/contratos').flush(
      ok([
        { id: 10, estado: 'ACTIVO', inquilinoNombre: 'Ana', habitacionNumero: '201', fechaFin: iso(3) },
        { id: 11, estado: 'ACTIVO', inquilinoNombre: 'Luis', habitacionNumero: '102', fechaFin: iso(20) },
        { id: 12, estado: 'ACTIVO', inquilinoNombre: 'Eva', habitacionNumero: '103', fechaFin: iso(90) },
      ])
    );

    pedido('/mantenimiento').flush(
      ok([
        { id: 20, estado: 'ABIERTO', prioridad: 'URGENTE', problema: 'Cortocircuito', propiedadNombre: 'Casa', habitacionNumero: '202' },
        { id: 21, estado: 'EN_PROCESO', prioridad: 'ALTA', problema: 'Fuga', propiedadNombre: 'Casa', habitacionNumero: '102' },
        { id: 22, estado: 'ABIERTO', prioridad: 'MEDIA', problema: 'Puerta', propiedadNombre: 'Casa', habitacionNumero: '201' },
        { id: 23, estado: 'RESUELTO', prioridad: 'URGENTE', problema: 'Foco', propiedadNombre: 'Casa', habitacionNumero: '101' },
      ])
    );
  }

  it('builds a notification only for what needs attention', () => {
    cargarEscenario();

    const ids = service.items().map((n) => n.id);

    // Pagos: el vencido (1) y el que vence en 2 días (2); no el de 20 días.
    expect(ids).toContain('pago-1');
    expect(ids).toContain('pago-2');
    expect(ids).not.toContain('pago-3');
    // Contratos: vence en 3 y en 20 días; no en 90.
    expect(ids).toContain('contrato-10');
    expect(ids).toContain('contrato-11');
    expect(ids).not.toContain('contrato-12');
    // Mantenimiento: urgente y alta sin resolver; ni media ni resueltos.
    expect(ids).toContain('ticket-20');
    expect(ids).toContain('ticket-21');
    expect(ids).not.toContain('ticket-22');
    expect(ids).not.toContain('ticket-23');
    expect(ids.length).toBe(6);
  });

  it('puts critical notices first and labels them correctly', () => {
    cargarEscenario();

    const niveles = service.items().map((n) => n.nivel);
    const primerAviso = niveles.indexOf('aviso');

    expect(niveles.slice(0, primerAviso).every((n) => n === 'critico')).toBeTrue();
    expect(niveles.slice(primerAviso).every((n) => n === 'aviso')).toBeTrue();

    const porId = (id: string) => service.items().find((n) => n.id === id)!;
    expect(porId('pago-1').nivel).toBe('critico');
    expect(porId('pago-1').titulo).toBe('Pago vencido');
    expect(porId('pago-2').nivel).toBe('aviso');
    expect(porId('contrato-10').nivel).toBe('critico'); // vence en 3 días (<= 7)
    expect(porId('contrato-11').nivel).toBe('aviso');
    expect(porId('ticket-20').nivel).toBe('critico');
    expect(porId('ticket-21').nivel).toBe('aviso');
  });

  it('counts unread and remembers what was read', () => {
    cargarEscenario();
    expect(service.noLeidas()).toBe(6);

    service.marcarLeida('pago-1');

    expect(service.noLeidas()).toBe(5);
    expect(service.items().find((n) => n.id === 'pago-1')!.leida).toBeTrue();
    expect(JSON.parse(localStorage.getItem(LEIDAS_KEY)!)).toEqual(['pago-1']);
  });

  it('marks everything as read and can reset it', () => {
    cargarEscenario();

    service.marcarTodasLeidas();
    expect(service.noLeidas()).toBe(0);

    service.restablecerLeidas();
    expect(service.noLeidas()).toBe(6);
  });

  it('hides the types the owner turned off', () => {
    cargarEscenario();

    service.setPreferencia('pago', false);

    expect(service.items().some((n) => n.tipo === 'pago')).toBeFalse();
    expect(service.items().length).toBe(4);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!).pago).toBeFalse();

    service.setPreferencia('pago', true);
    expect(service.items().length).toBe(6);
  });

  it('keeps showing the other sources when one fails', () => {
    service.refresh(true);

    pedido('/pagos').flush({}, { status: 500, statusText: 'Error' });
    pedido('/contratos').flush(ok([{ id: 10, estado: 'ACTIVO', inquilinoNombre: 'Ana', habitacionNumero: '201', fechaFin: iso(3) }]));
    pedido('/mantenimiento').flush(ok([]));

    expect(service.items().map((n) => n.id)).toEqual(['contrato-10']);
    expect(service.loading()).toBeFalse();
  });

  it('does not refetch within the throttle window unless forced', () => {
    service.refresh(true);
    pedido('/pagos').flush(ok([]));
    pedido('/contratos').flush(ok([]));
    pedido('/mantenimiento').flush(ok([]));

    service.refresh();
    http.expectNone((r) => r.url.endsWith('/pagos'));

    service.refresh(true);
    pedido('/pagos').flush(ok([]));
    pedido('/contratos').flush(ok([]));
    pedido('/mantenimiento').flush(ok([]));
  });
});

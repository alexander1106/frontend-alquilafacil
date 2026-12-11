import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { Pago } from '../../../../core/models/pago.model';
import { AdminPagos } from './pagos';

const ok = (data: unknown) => ({ success: true, status: 200, message: 'ok', timestamp: '', data });

/** Un pago con valores razonables; cada test pisa lo que necesita. */
function pago(parcial: Partial<Pago>): Pago {
  return {
    id: 1,
    inquilinoId: 7,
    inquilinoNombre: 'Ana Torres',
    habitacionId: 3,
    habitacionNumero: '201',
    propiedadId: 1,
    propiedadNombre: 'Casa Demo',
    periodo: '2026-11-01',
    monto: 100,
    fechaVencimiento: '2026-11-05',
    fechaPago: null,
    metodo: null,
    estado: 'PENDIENTE',
    vencido: false,
    notas: null,
    createdAt: '',
    updatedAt: '',
    ...parcial,
  };
}

describe('AdminPagos', () => {
  let fixture: ComponentFixture<AdminPagos>;
  let component: AdminPagos;
  let http: HttpTestingController;

  const pagado = pago({ id: 1, monto: 350, estado: 'PAGADO', fechaPago: '2026-11-04', metodo: 'YAPE', inquilinoNombre: 'Carlos' });
  const pendiente = pago({ id: 2, monto: 400, inquilinoNombre: 'Lucía' });
  const vencido = pago({ id: 3, monto: 500, vencido: true, periodo: '2026-10-01', inquilinoNombre: 'Jorge' });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPagos],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminPagos);
    component = fixture.componentInstance;
    fixture.detectChanges(); // ngOnInit -> load()

    http.expectOne(`${environment.apiUrl}/pagos`).flush(ok([pagado, pendiente, vencido]));
    http.expectOne(`${environment.apiUrl}/propiedades`).flush(ok([]));
    http.expectOne(`${environment.apiUrl}/inquilinos`).flush(ok([]));
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('loads and lists the payments', () => {
    expect(component.loading()).toBeFalse();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(3);
  });

  it('splits the money into collected, to collect and overdue', () => {
    expect(component.resumen()).toEqual({ cobrado: 350, porCobrar: 400, vencido: 500 });
  });

  it('filters overdue payments', () => {
    component.estadoFilter.set('VENCIDO');

    expect(component.filtered().map((p) => p.inquilinoNombre)).toEqual(['Jorge']);
    expect(component.resumen()).toEqual({ cobrado: 0, porCobrar: 0, vencido: 500 });
  });

  it('keeps "pendiente" apart from "vencido"', () => {
    component.estadoFilter.set('PENDIENTE');

    expect(component.filtered().map((p) => p.inquilinoNombre)).toEqual(['Lucía']);
  });

  it('searches by tenant name', () => {
    component.search.set('car');

    expect(component.filtered().map((p) => p.inquilinoNombre)).toEqual(['Carlos']);
  });

  it('filters by month', () => {
    component.mesFilter.set('2026-10');

    expect(component.filtered().map((p) => p.inquilinoNombre)).toEqual(['Jorge']);
    expect(component.meses()).toEqual(['2026-11', '2026-10']);
  });

  it('"cobrar" marks the payment as paid in cash and refreshes the totals', () => {
    component.cobrar(pendiente);

    const req = http.expectOne({ method: 'PUT', url: `${environment.apiUrl}/pagos/2` });
    expect(req.request.body.estado).toBe('PAGADO');
    expect(req.request.body.metodo).toBe('EFECTIVO');
    expect(req.request.body.monto).toBe(400);
    expect(req.request.body.fechaPago).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    req.flush(ok({ ...pendiente, estado: 'PAGADO', metodo: 'EFECTIVO', fechaPago: '2026-11-10' }));

    expect(component.resumen()).toEqual({ cobrado: 750, porCobrar: 0, vencido: 500 });
  });

  it('"revertir" sends the payment back to pending without date or method', () => {
    component.revertir(pagado);

    const req = http.expectOne({ method: 'PUT', url: `${environment.apiUrl}/pagos/1` });
    expect(req.request.body.estado).toBe('PENDIENTE');
    expect(req.request.body.fechaPago).toBeNull();
    expect(req.request.body.metodo).toBeNull();

    req.flush(ok({ ...pagado, estado: 'PENDIENTE', metodo: null, fechaPago: null }));
  });

  it('asks for confirmation before deleting and removes it afterwards', () => {
    component.askDelete(pendiente);
    expect(component.deleteTarget()).toBe(pendiente);

    component.confirmDelete();
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/pagos/2` }).flush(ok(null));

    // Tras borrar recarga la lista.
    http.expectOne(`${environment.apiUrl}/pagos`).flush(ok([pagado, vencido]));
    http.expectOne(`${environment.apiUrl}/propiedades`).flush(ok([]));
    http.expectOne(`${environment.apiUrl}/inquilinos`).flush(ok([]));

    expect(component.deleteTarget()).toBeNull();
    expect(component.pagos().length).toBe(2);
  });
});

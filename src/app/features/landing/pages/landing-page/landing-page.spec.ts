import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { LandingPage } from './landing-page';

describe('LandingPage', () => {
  let component: LandingPage;
  let fixture: ComponentFixture<LandingPage>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);

    fixture = TestBed.createComponent(LandingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('af_session');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('the demo button signs in through the demo endpoint and goes to the owner panel', () => {
    component.enterDemo('propietario');
    expect(component.demoLoading()).toBeTrue();

    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/auth/demo` }).flush({
      success: true,
      status: 200,
      message: 'Ingreso a la demo.',
      timestamp: '',
      data: { token: 'jwt-demo', tipo: 'Bearer', usuario: 'demo', rol: 'ADMINISTRADOR', expiraEnMs: 60_000, cuenta: null },
    });

    expect(component.demoLoading()).toBeFalse();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/dashboard', { replaceUrl: true });
  });

  it('shows the backend message when the demo is not available', () => {
    component.enterDemo('propietario');

    http
      .expectOne(`${environment.apiUrl}/auth/demo`)
      .flush({ success: false, status: 404, message: 'La demo no está disponible.' }, { status: 404, statusText: 'Not Found' });

    expect(component.demoLoading()).toBeFalse();
    expect(component.loginError()).toBe('La demo no está disponible.');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('ignores a second click while the demo request is in flight', () => {
    component.enterDemo('propietario');
    component.enterDemo('propietario');

    http.expectOne(`${environment.apiUrl}/auth/demo`).flush({}, { status: 500, statusText: 'Error' });
  });
});

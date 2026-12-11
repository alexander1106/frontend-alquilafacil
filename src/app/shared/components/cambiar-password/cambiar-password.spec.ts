import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { CambiarPassword } from './cambiar-password';

describe('CambiarPassword', () => {
  let fixture: ComponentFixture<CambiarPassword>;
  let component: CambiarPassword;
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/auth/password`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CambiarPassword],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CambiarPassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function llenar(actual: string, nueva: string, repetir: string): void {
    component.actual.set(actual);
    component.nueva.set(nueva);
    component.repetir.set(repetir);
  }

  it('does not call the server when the form is invalid and shows what is wrong', () => {
    component.submit();

    expect(component.errors().actual).toBeTruthy();
    expect(component.errors().nueva).toBeTruthy();
    http.expectNone(url);
  });

  it('requires at least 8 characters', () => {
    llenar('vieja-1234', 'corta', 'corta');
    component.submit();

    expect(component.errors().nueva).toContain('8');
    http.expectNone(url);
  });

  it('rejects a new password equal to the current one', () => {
    llenar('misma-1234', 'misma-1234', 'misma-1234');
    component.submit();

    expect(component.errors().nueva).toContain('distinta');
    http.expectNone(url);
  });

  it('rejects when the confirmation does not match', () => {
    llenar('vieja-1234', 'nueva-1234', 'nueva-9999');
    component.submit();

    expect(component.errors().repetir).toContain('no coinciden');
    http.expectNone(url);
  });

  it('sends the passwords and clears the form on success', () => {
    llenar('vieja-1234', 'nueva-1234', 'nueva-1234');

    component.submit();

    const req = http.expectOne({ method: 'PUT', url });
    expect(req.request.body).toEqual({ passwordActual: 'vieja-1234', passwordNueva: 'nueva-1234' });
    expect(component.saving()).toBeTrue();

    req.flush({ success: true, status: 200, message: 'Contraseña actualizada correctamente.', data: null, timestamp: '' });

    expect(component.saving()).toBeFalse();
    expect(component.actual()).toBe('');
    expect(component.nueva()).toBe('');
    expect(component.repetir()).toBe('');
  });

  it('shows the backend message when the current password is wrong and keeps what was typed', () => {
    llenar('incorrecta', 'nueva-1234', 'nueva-1234');

    component.submit();
    http
      .expectOne(url)
      .flush({ success: false, status: 400, message: 'La contraseña actual no es correcta.' }, { status: 400, statusText: 'Bad Request' });

    expect(component.serverError()).toBe('La contraseña actual no es correcta.');
    expect(component.saving()).toBeFalse();
    expect(component.nueva()).toBe('nueva-1234');
  });

  it('ignores a second submit while saving', () => {
    llenar('vieja-1234', 'nueva-1234', 'nueva-1234');

    component.submit();
    component.submit();

    http.expectOne(url).flush({ success: true, status: 200, message: 'ok', data: null, timestamp: '' });
  });
});

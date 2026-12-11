import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast.service';
import { apiErrorMessage } from '../../../core/utils/api-error';

const PASSWORD_MIN = 8;

type FieldKey = 'actual' | 'nueva' | 'repetir';

/** Formulario de cambio de contraseña de la cuenta autenticada (propietario o superadmin). */
@Component({
  selector: 'app-cambiar-password',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './cambiar-password.html',
  styleUrl: './cambiar-password.css',
})
export class CambiarPassword {
  readonly passwordMin = PASSWORD_MIN;

  actual = signal('');
  nueva = signal('');
  repetir = signal('');
  submitted = signal(false);
  saving = signal(false);
  serverError = signal<string | null>(null);

  readonly errors = computed<Partial<Record<FieldKey, string>>>(() => (this.submitted() ? this.validate() : {}));

  constructor(
    private readonly auth: AuthService,
    private readonly toast: ToastService
  ) {}

  private validate(): Partial<Record<FieldKey, string>> {
    const errors: Partial<Record<FieldKey, string>> = {};
    if (!this.actual()) errors.actual = 'Ingresa tu contraseña actual.';
    if (this.nueva().length < PASSWORD_MIN) errors.nueva = `Usa al menos ${PASSWORD_MIN} caracteres.`;
    else if (this.nueva() === this.actual()) errors.nueva = 'La nueva contraseña debe ser distinta de la actual.';
    if (this.repetir() !== this.nueva()) errors.repetir = 'Las contraseñas no coinciden.';
    return errors;
  }

  submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    this.serverError.set(null);
    if (Object.keys(this.validate()).length > 0) return;

    this.saving.set(true);
    this.auth.changePassword(this.actual(), this.nueva()).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.toast.success(res.message || 'Contraseña actualizada correctamente.');
        this.actual.set('');
        this.nueva.set('');
        this.repetir.set('');
        this.submitted.set(false);
      },
      error: (err) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err));
      },
    });
  }
}

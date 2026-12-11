import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth';

/** Pantalla de login única: el backend decide el rol y se redirige al panel correspondiente. */
@Component({
  selector: 'app-super-admin',
  imports: [CommonModule, FormsModule],
  templateUrl: './super-admin.html',
  styleUrl: './super-admin.css',
})
export class SuperAdmin implements AfterViewInit, OnDestroy {
  @ViewChild('usuarioInput', { static: true }) usuarioInput!: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput', { static: true }) passwordInput!: ElementRef<HTMLInputElement>;

  usuario = signal('');
  password = signal('');
  passwordVisible = signal(false);
  loading = signal(false);
  errorMessage = signal<string | null>(null);
  submitted = signal(false);

  readonly usuarioError = computed(() =>
    this.submitted() && !this.usuario().trim() ? 'Ingresa tu usuario.' : null
  );
  readonly passwordError = computed(() =>
    this.submitted() && !this.password() ? 'Ingresa tu contraseña.' : null
  );

  constructor(private readonly auth: AuthService) {}

  /** Aviso pendiente (ej. "Tu sesión venció, inicia sesión nuevamente."). */
  get notice(): string | null {
    return this.auth.notice();
  }

  ngAfterViewInit(): void {
    this.usuarioInput.nativeElement.focus();
  }

  ngOnDestroy(): void {
    this.auth.notice.set(null);
  }

  togglePasswordVisibility(): void {
    this.passwordVisible.update((v) => !v);
  }

  submit(): void {
    if (this.loading()) return;

    this.errorMessage.set(null);
    this.submitted.set(true);

    if (this.usuarioError()) {
      this.usuarioInput.nativeElement.focus();
      return;
    }
    if (this.passwordError()) {
      this.passwordInput.nativeElement.focus();
      return;
    }

    this.loading.set(true);
    this.auth.signIn(this.usuario(), this.password()).subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.goHome();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(this.auth.describeLoginError(err));
        // Se conserva el usuario escrito; solo se limpia la contraseña.
        this.password.set('');
        this.submitted.set(false);
        this.passwordInput.nativeElement.focus();
      },
    });
  }
}

import { Component, OnInit, computed, signal } from '@angular/core';
import { AuthService } from '../../../../core/services/auth';
import { DemoAdminService, DemoEstado } from '../../../../core/services/demo-admin.service';
import { ToastService } from '../../../../core/services/toast.service';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { CambiarPassword } from '../../../../shared/components/cambiar-password/cambiar-password';

@Component({
  selector: 'app-super-admin-configuracion',
  standalone: true,
  imports: [CambiarPassword],
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class SuperAdminConfiguracion implements OnInit {
  constructor(
    readonly auth: AuthService,
    private readonly demoAdmin: DemoAdminService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.auth.refreshCuenta();
    this.cargarDemo();
  }

  readonly inicial = computed(() => (this.auth.cuenta()?.nombre ?? this.auth.usuario() ?? '?').charAt(0).toUpperCase());

  // ---------- Cuenta demo ----------
  demo = signal<DemoEstado | null>(null);
  demoError = signal<string | null>(null);
  /** El reinicio borra datos: pide una segunda confirmación. */
  confirmando = signal(false);
  reiniciando = signal(false);

  cargarDemo(): void {
    this.demoError.set(null);
    this.demoAdmin.estado().subscribe({
      next: (res) => this.demo.set(res.data),
      error: (err) => this.demoError.set(apiErrorMessage(err)),
    });
  }

  reiniciarDemo(): void {
    if (this.reiniciando()) return;
    this.reiniciando.set(true);

    this.demoAdmin.reiniciar().subscribe({
      next: (res) => {
        this.reiniciando.set(false);
        this.confirmando.set(false);
        this.demo.set(res.data);
        this.toast.success(res.message || 'La demo se reinició.');
      },
      error: (err) => {
        this.reiniciando.set(false);
        this.toast.error(apiErrorMessage(err));
      },
    });
  }
}

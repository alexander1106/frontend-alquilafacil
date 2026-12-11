import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth';
import { NotificacionesService } from '../../../../core/services/notificaciones.service';
import { SoporteService } from '../../../../core/services/soporte.service';
import { ToastService } from '../../../../core/services/toast.service';
import { NotificacionTipo } from '../../../../core/models/notificacion.model';
import { PRIORIDADES_SOPORTE, SoportePrioridad, SoporteTicket, prioridadSoporteLabel } from '../../../../core/models/soporte.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate } from '../../../../core/utils/format';
import { CambiarPassword } from '../../../../shared/components/cambiar-password/cambiar-password';

/** El plan guarda 999 para "ilimitados". */
const ILIMITADO = 999;
const ASUNTO_MAX = 200;
const MENSAJE_MAX = 2000;

const ESTADO_PLAN: Record<string, { texto: string; clase: string }> = {
  AL_DIA: { texto: 'Al día', clase: 'ok' },
  EN_PRUEBA: { texto: 'En prueba', clase: 'info' },
  VENCIDO: { texto: 'Vencido', clase: 'bad' },
};

interface Medidor {
  actual: number;
  limite: number | null;
  pct: number;
  /** ok < 80 % · warn desde 80 % · full al llegar al límite. */
  nivel: 'ok' | 'warn' | 'full';
}

function medidor(actual: number | null | undefined, limite: number | null | undefined): Medidor {
  const usado = actual ?? 0;
  const tope = limite == null || limite >= ILIMITADO ? null : limite;
  const pct = tope ? Math.min(100, Math.round((usado / tope) * 100)) : 0;
  return { actual: usado, limite: tope, pct, nivel: pct >= 100 ? 'full' : pct >= 80 ? 'warn' : 'ok' };
}

@Component({
  selector: 'app-admin-configuracion',
  standalone: true,
  imports: [FormsModule, CambiarPassword],
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.css',
})
export class AdminConfiguracion implements OnInit {
  readonly formatDate = formatDate;
  readonly prioridadLabel = prioridadSoporteLabel;
  readonly prioridades = PRIORIDADES_SOPORTE;
  readonly asuntoMax = ASUNTO_MAX;
  readonly mensajeMax = MENSAJE_MAX;

  readonly avisos: { tipo: NotificacionTipo; titulo: string; descripcion: string }[] = [
    { tipo: 'pago', titulo: 'Pagos', descripcion: 'Pagos vencidos y los que vencen en los próximos 3 días.' },
    { tipo: 'contrato', titulo: 'Contratos', descripcion: 'Contratos que vencen en los próximos 30 días o ya vencieron.' },
    { tipo: 'mantenimiento', titulo: 'Mantenimiento', descripcion: 'Tickets de prioridad alta o urgente sin resolver.' },
  ];

  constructor(
    readonly auth: AuthService,
    readonly notificaciones: NotificacionesService,
    private readonly soporte: SoporteService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    // Trae también correo, teléfono y ciudad, que la sesión guardada puede no tener.
    this.auth.refreshCuenta();
    this.cargarConsultas();
  }

  // ---------- Cuenta y plan ----------
  readonly inicial = computed(() => (this.auth.cuenta()?.nombre ?? this.auth.usuario() ?? '?').charAt(0).toUpperCase());

  readonly estadoPlan = computed(() => ESTADO_PLAN[this.auth.cuenta()?.estadoPagoPlan ?? ''] ?? null);

  readonly usoPropiedades = computed(() => {
    const c = this.auth.cuenta();
    return medidor(c?.propiedadesActuales, c?.propiedadesPermitidas);
  });

  readonly usoHabitaciones = computed(() => {
    const c = this.auth.cuenta();
    return medidor(c?.cuartosActuales, c?.cuartosPermitidos);
  });

  // ---------- Avisos ----------
  toggleAviso(tipo: NotificacionTipo): void {
    this.notificaciones.setPreferencia(tipo, !this.notificaciones.preferencias()[tipo]);
  }

  restablecerLeidos(): void {
    this.notificaciones.restablecerLeidas();
    this.toast.success('Los avisos vuelven a aparecer como nuevos.');
  }

  // ---------- Ayuda y soporte ----------
  consultas = signal<SoporteTicket[]>([]);
  consultasLoading = signal(true);
  consultasError = signal<string | null>(null);

  asunto = signal('');
  mensaje = signal('');
  prioridad = signal<SoportePrioridad>('MEDIA');
  consultaSubmitted = signal(false);
  enviando = signal(false);
  consultaServerError = signal<string | null>(null);

  readonly consultaErrors = computed(() => {
    if (!this.consultaSubmitted()) return {} as { asunto?: string; mensaje?: string };
    const errors: { asunto?: string; mensaje?: string } = {};
    if (!this.asunto().trim()) errors.asunto = 'Cuéntanos de qué trata tu consulta.';
    if (!this.mensaje().trim()) errors.mensaje = 'Escribe tu mensaje.';
    return errors;
  });

  cargarConsultas(): void {
    this.consultasLoading.set(true);
    this.consultasError.set(null);
    this.soporte.getAll().subscribe({
      next: (res) => {
        this.consultas.set(res.data ?? []);
        this.consultasLoading.set(false);
      },
      error: (err) => {
        this.consultasLoading.set(false);
        this.consultasError.set(apiErrorMessage(err));
      },
    });
  }

  enviarConsulta(): void {
    if (this.enviando()) return;
    this.consultaSubmitted.set(true);
    this.consultaServerError.set(null);
    if (Object.keys(this.consultaErrors()).length > 0) return;

    this.enviando.set(true);
    this.soporte
      .create({ asunto: this.asunto().trim(), mensaje: this.mensaje().trim(), prioridad: this.prioridad() })
      .subscribe({
        next: (res) => {
          this.enviando.set(false);
          this.toast.success(res.message || 'Consulta enviada.');
          this.asunto.set('');
          this.mensaje.set('');
          this.prioridad.set('MEDIA');
          this.consultaSubmitted.set(false);
          this.cargarConsultas();
        },
        error: (err) => {
          this.enviando.set(false);
          this.consultaServerError.set(apiErrorMessage(err));
        },
      });
  }
}

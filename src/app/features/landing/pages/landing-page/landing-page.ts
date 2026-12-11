import { Component, ElementRef, ViewChild, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth';
import { ComoFunciona } from '../../components/como-funciona/como-funciona';
import { VistaPrevia } from '../../components/vista-previa/vista-previa';

interface PlanFeature {
  text: string;
  included: boolean;
}

interface Plan {
  badge: string;
  name: string;
  price: string;
  period: string;
  features: PlanFeature[];
  cta: string;
  featured: boolean;
  tag?: string;
}

interface Feature {
  icon: 'zap' | 'phone' | 'shield' | 'doc' | 'tool' | 'chart';
  title: string;
  description: string;
}

@Component({
  selector: 'app-landing-page',
  imports: [CommonModule, FormsModule, RouterLink, ComoFunciona, VistaPrevia],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.css',
})
export class LandingPage {
  constructor(private readonly auth: AuthService) {}

  // ---------- Modal de Ingreso ----------
  loginModalOpen = signal(false);

  // Campos de ingreso
  loginUsuario = signal('');
  loginPassword = signal('');
  loginSubmitted = signal(false);
  loginLoading = signal(false);
  demoLoading = signal(false);
  loginError = signal<string | null>(null);

  readonly loginUsuarioError = computed(() =>
    this.loginSubmitted() && !this.loginUsuario().trim() ? 'Ingresa tu usuario.' : null
  );
  readonly loginPasswordError = computed(() =>
    this.loginSubmitted() && !this.loginPassword() ? 'Ingresa tu contraseña.' : null
  );

  @ViewChild('loginPasswordInput') loginPasswordInput?: ElementRef<HTMLInputElement>;

  /** Autofoco en Usuario cuando se abre el modal de ingreso. */
  @ViewChild('loginUsuarioInput') set loginUsuarioInput(el: ElementRef<HTMLInputElement> | undefined) {
    el?.nativeElement.focus();
  }

  openLoginModal(): void {
    this.loginModalOpen.set(true);
  }

  closeLoginModal(): void {
    this.loginModalOpen.set(false);
    this.loginUsuario.set('');
    this.loginPassword.set('');
    this.loginSubmitted.set(false);
    this.loginError.set(null);
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeLoginModal();
    }
  }

  /** Mismo login único que /login: el backend decide el rol y se redirige a su panel. */
  submitLogin(): void {
    if (this.loginLoading()) return;

    this.loginError.set(null);
    this.loginSubmitted.set(true);
    if (this.loginUsuarioError() || this.loginPasswordError()) return;

    this.loginLoading.set(true);
    this.auth.signIn(this.loginUsuario(), this.loginPassword()).subscribe({
      next: () => {
        this.loginLoading.set(false);
        this.closeLoginModal();
        this.auth.goHome();
      },
      error: (err) => {
        this.loginLoading.set(false);
        this.loginError.set(this.auth.describeLoginError(err));
        // Se conserva el usuario escrito; solo se limpia la contraseña.
        this.loginPassword.set('');
        this.loginSubmitted.set(false);
        this.loginPasswordInput?.nativeElement.focus();
      },
    });
  }

  /** Entra a una cuenta demo (real en la BD) y va a su panel. */
  enterDemo(tipo: 'propietario' | 'superadmin'): void {
    if (this.demoLoading() || this.loginLoading()) return;

    this.loginError.set(null);
    this.demoLoading.set(true);
    this.auth.signInDemo(tipo).subscribe({
      next: () => {
        this.demoLoading.set(false);
        this.closeLoginModal();
        this.auth.goHome();
      },
      error: (err) => {
        this.demoLoading.set(false);
        this.loginError.set(this.auth.describeLoginError(err));
      },
    });
  }

  // ---------- Resto del estado existente ----------
  habitaciones = signal(10);
  alquilerPromedio = signal(450);
  horasPerdidas = signal(15);

  readonly habitacionesRange = { min: 1, max: 50 };
  readonly alquilerRange = { min: 100, max: 2000, step: 10 };
  readonly horasRange = { min: 1, max: 40 };

  readonly cities: string[] = ['Tarapoto', 'Moyobamba', 'Rioja', 'Chachapoyas', 'Iquitos', 'Chiclayo'];

  readonly avatars: string[] = [
    'https://i.pravatar.cc/80?img=12',
    'https://i.pravatar.cc/80?img=32',
    'https://i.pravatar.cc/80?img=47',
    'https://i.pravatar.cc/80?img=5'
  ];

  readonly features: Feature[] = [
    {
      icon: 'zap',
      title: 'Cobros del mes automáticos',
      description: 'El pago de cada inquilino se genera solo y ves al instante quién pagó, quién debe y cuánto.',
    },
    {
      icon: 'phone',
      title: 'Recordatorios por correo',
      description: 'Avisa antes del vencimiento, el mismo día y cuando ya venció, sin repetir mensajes.',
    },
    {
      icon: 'doc',
      title: 'Contratos y alertas',
      description: 'Genera el contrato listo para imprimir y entérate antes de que venza.',
    },
    {
      icon: 'shield',
      title: 'Control de gastos',
      description: 'Registra luz, agua, internet y reparaciones por propiedad.',
    },
    {
      icon: 'tool',
      title: 'Mantenimiento',
      description: 'Anota cada problema con su prioridad y sigue su estado hasta resolverlo.',
    },
    {
      icon: 'chart',
      title: 'Reportes claros',
      description: 'Ingresos contra gastos, morosidad y ocupación en una sola pantalla.',
    }
  ];

  readonly plans: Plan[] = [
    {
      badge: 'EMPRENDEDOR',
      name: 'Plan Inicial',
      price: 'S/ 0',
      period: '/ de por vida',
      featured: false,
      cta: 'Empezar Gratis',
      features: [
        { text: 'Hasta 3 habitaciones', included: true },
        { text: 'Registro básico de inquilinos', included: true },
        { text: 'Historial de pagos', included: true },
        { text: 'Soporte prioritario', included: false }
      ]
    },
    {
      badge: 'INVERSIONISTA',
      name: 'Plan Pro',
      price: 'S/ 49',
      period: '/mes',
      featured: true,
      tag: 'EL MÁS VENDIDO',
      cta: 'Comenzar Plan Pro',
      features: [
        { text: 'Habitaciones ilimitadas', included: true },
        { text: 'Avisos automáticos de WhatsApp', included: true },
        { text: 'Generador de Recibos PDF', included: true },
        { text: 'Reportes Financieros Avanzados', included: true },
        { text: 'Soporte técnico por WhatsApp', included: true }
      ]
    },
    {
      badge: 'DUEÑO DE EDIFICIOS',
      name: 'Plan Multi-Propiedad',
      price: 'S/ 99',
      period: '/mes',
      featured: false,
      cta: 'Elegir Plan Premium',
      features: [
        { text: 'Múltiples propiedades / ciudades', included: true },
        { text: 'Control de medidores de luz/agua', included: true },
        { text: 'Multi-usuario (co-administradores)', included: true },
        { text: 'Conciliación bancaria automatizada', included: true }
      ]
    }
  ];


  dineroRecuperado = computed(() => {
    const rentaAnual = this.habitaciones() * this.alquilerPromedio() * 12;
    return Math.round(rentaAnual * 0.12);
  });

  tiempoLibreMensual = computed(() => Math.round(this.horasPerdidas() * 0.8));

  diasLibresAnual = computed(() => Math.round((this.tiempoLibreMensual() * 12) / 8));

  valorTotalAnual = computed(() => {
    const valorTiempo = this.tiempoLibreMensual() * 12 * 25;
    return Math.round(this.dineroRecuperado() + valorTiempo);
  });

  formatSoles(value: number): string {
    return 'S/ ' + value.toLocaleString('es-PE');
  }
}

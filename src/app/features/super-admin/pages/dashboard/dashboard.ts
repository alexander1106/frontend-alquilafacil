import { Component, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PropietariosService } from '../../../../core/services/propietarios.service';
import { PlanesService } from '../../../../core/services/planes.service';
import { HabitacionesService } from '../../../../core/services/habitaciones.service';
import { PagosPlataformaService } from '../../../../core/services/pagos-plataforma.service';
import { PropietarioResponse } from '../../../../core/models/propietario.model';
import { Plan } from '../../../../core/models/plan.model';
import { PagoPlataforma } from '../../../../core/models/pago-plataforma.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatMoney } from '../../../../core/utils/format';

const CIUDADES_MAX = 8;

interface OverdueOwner {
  name: string;
  city: string;
  plan: string;
}

interface PlanDistribution {
  name: string;
  clients: number;
  percent: number;
}

interface CityReach {
  name: string;
  owners: number;
}

@Component({
  selector: 'app-super-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class SuperAdminDashboard implements OnInit {
  loading = signal(true);
  loadError = signal<string | null>(null);

  private readonly propietarios = signal<PropietarioResponse[]>([]);
  private readonly planes = signal<Plan[]>([]);
  private readonly pagos = signal<PagoPlataforma[]>([]);
  private readonly cuartos = signal(0);

  private readonly activos = computed(() => this.propietarios().filter((p) => p.estadoCuenta === 'activo'));

  readonly stats = computed(() => {
    const total = this.propietarios().length;
    const activos = this.activos().length;
    const inactivos = total - activos;

    // MRR: lo que la plataforma debería facturar cada mes con las cuentas activas.
    const precioPorPlan = new Map(this.planes().map((p) => [p.id, p.precioMensual]));
    const mrr = this.activos().reduce((sum, p) => sum + (precioPorPlan.get(p.planId) ?? 0), 0);

    const mesActual = new Date();
    const clave = `${mesActual.getFullYear()}-${String(mesActual.getMonth() + 1).padStart(2, '0')}`;
    const recaudadoMes = this.pagos()
      .filter((p) => p.estado === 'PAGADO' && (p.fechaPago ?? p.periodo).startsWith(clave))
      .reduce((sum, p) => sum + p.monto, 0);

    return {
      mrr: formatMoney(mrr),
      mrrDetail: `Cobrado este mes: ${formatMoney(recaudadoMes)}`,
      owners: total,
      ownersDetail: `${activos} ${activos === 1 ? 'activo' : 'activos'} • ${inactivos} ${inactivos === 1 ? 'inactivo' : 'inactivos'}`,
      rooms: this.cuartos(),
      roomsDetail: total ? `Promedio ${(this.cuartos() / total).toFixed(1)} cuartos / propietario` : 'Sin propietarios aún',
      inactivas: total ? `${Math.round((inactivos / total) * 100)}%` : '0%',
      inactivasDetail: inactivos === 0 ? 'Todas las cuentas están activas' : `${inactivos} de ${total} cuentas sin acceso`,
    };
  });

  readonly overdueOwners = computed<OverdueOwner[]>(() =>
    this.propietarios()
      .filter((p) => p.estadoPagoPlan === 'VENCIDO')
      .map((p) => ({ name: p.nombre, city: p.ciudadNombre, plan: p.planNombre }))
  );

  readonly plans = computed<PlanDistribution[]>(() => {
    const total = this.propietarios().length;
    const precios = new Map(this.planes().map((p) => [p.id, p.precioMensual]));
    const porPlan = new Map<number, { nombre: string; clients: number }>();

    for (const p of this.propietarios()) {
      const fila = porPlan.get(p.planId) ?? { nombre: p.planNombre, clients: 0 };
      fila.clients++;
      porPlan.set(p.planId, fila);
    }

    return [...porPlan.entries()]
      .sort((a, b) => b[1].clients - a[1].clients)
      .map(([id, f]) => ({
        name: `${f.nombre} (${formatMoney(precios.get(id) ?? 0)} / mes)`,
        clients: f.clients,
        percent: total ? Math.round((f.clients / total) * 100) : 0,
      }));
  });

  readonly cities = computed<CityReach[]>(() => {
    const porCiudad = new Map<string, number>();
    for (const p of this.propietarios()) porCiudad.set(p.ciudadNombre, (porCiudad.get(p.ciudadNombre) ?? 0) + 1);

    return [...porCiudad.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, CIUDADES_MAX)
      .map(([name, owners]) => ({ name, owners }));
  });

  constructor(
    private readonly router: Router,
    private readonly propietariosService: PropietariosService,
    private readonly planesService: PlanesService,
    private readonly habitacionesService: HabitacionesService,
    private readonly pagosService: PagosPlataformaService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      propietarios: this.propietariosService.getAll(),
      planes: this.planesService.getAll(),
      habitaciones: this.habitacionesService.getAll(),
      pagos: this.pagosService.getAll(),
    }).subscribe({
      next: (res) => {
        this.propietarios.set(res.propietarios.data ?? []);
        this.planes.set(res.planes.data ?? []);
        this.cuartos.set((res.habitaciones.data ?? []).length);
        this.pagos.set(res.pagos.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  goTo(ruta: string): void {
    this.router.navigateByUrl(ruta);
  }

  goToClientes(): void {
    this.goTo('/super-admin/clientes');
  }
}

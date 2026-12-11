import { Component, OnInit, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PagosService } from '../../../../core/services/pagos.service';
import { GastosService } from '../../../../core/services/gastos.service';
import { HabitacionesService } from '../../../../core/services/habitaciones.service';
import { Pago, periodoLabel } from '../../../../core/models/pago.model';
import { Gasto } from '../../../../core/models/gasto.model';
import { Habitacion } from '../../../../core/models/habitacion.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatMoney, ultimosMeses } from '../../../../core/utils/format';

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_GRAFICO = 6;
const VENCIMIENTOS_MAX = 5;

interface Delta {
  texto: string;
  subio: boolean;
  /** Si el cambio es favorable (más ingresos sí, más gastos no). */
  bueno: boolean;
}

interface Tarjeta {
  valor: string;
  delta: Delta | null;
  hint?: string;
}

interface DueItem {
  initial: string;
  name: string;
  detail: string;
  amount: string;
  status: 'VENCIDO' | 'PENDIENTE';
}

/** Variación porcentual contra el mes anterior; null si no hay con qué comparar. */
function variacion(actual: number, previo: number, masEsBueno: boolean): Delta | null {
  if (previo <= 0) return actual > 0 ? { texto: 'nuevo', subio: true, bueno: masEsBueno } : null;
  const pct = ((actual - previo) / previo) * 100;
  const subio = pct >= 0;
  return { texto: `${subio ? '+' : ''}${pct.toFixed(1)}%`, subio, bueno: subio === masEsBueno };
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class AdminDashboard implements OnInit {
  loading = signal(true);
  loadError = signal<string | null>(null);
  private readonly pagos = signal<Pago[]>([]);
  private readonly gastos = signal<Gasto[]>([]);
  private readonly habitaciones = signal<Habitacion[]>([]);

  /** Últimos meses ("AAAA-MM"); el último es el actual. */
  private readonly claves = ultimosMeses(MESES_GRAFICO);

  readonly months = this.claves.map((c) => MESES_CORTOS[Number(c.slice(5)) - 1]);

  private suma(lista: { monto: number }[]): number {
    return lista.reduce((s, x) => s + x.monto, 0);
  }

  private ingresosDe(clave: string): number {
    return this.suma(this.pagos().filter((p) => p.estado === 'PAGADO' && (p.fechaPago ?? p.periodo).startsWith(clave)));
  }

  private gastosDe(clave: string): number {
    return this.suma(this.gastos().filter((g) => g.fecha.startsWith(clave)));
  }

  readonly ingresosSerie = computed(() => this.claves.map((c) => this.ingresosDe(c)));
  readonly gastosSerie = computed(() => this.claves.map((c) => this.gastosDe(c)));

  readonly stats = computed<Record<'ingresos' | 'gastos' | 'utilidad' | 'ocupacion', Tarjeta>>(() => {
    const ing = this.ingresosSerie();
    const gas = this.gastosSerie();
    const i = ing.length - 1;

    const ocupadas = this.habitaciones().filter((h) => h.estado === 'OCUPADA').length;
    const total = this.habitaciones().length;

    return {
      ingresos: { valor: formatMoney(ing[i]), delta: variacion(ing[i], ing[i - 1], true) },
      gastos: { valor: formatMoney(gas[i]), delta: variacion(gas[i], gas[i - 1], false) },
      utilidad: {
        valor: formatMoney(ing[i] - gas[i]),
        delta: variacion(ing[i] - gas[i], ing[i - 1] - gas[i - 1], true),
      },
      ocupacion: {
        valor: `${total ? Math.round((ocupadas / total) * 100) : 0}%`,
        delta: null,
        hint: `${ocupadas} de ${total} habitaciones`,
      },
    };
  });

  /** Pagos sin cobrar: primero los vencidos, luego los que vencen antes. */
  readonly dueItems = computed<DueItem[]>(() =>
    this.pagos()
      .filter((p) => p.estado === 'PENDIENTE')
      .sort((a, b) => Number(b.vencido) - Number(a.vencido) || a.fechaVencimiento.localeCompare(b.fechaVencimiento))
      .slice(0, VENCIMIENTOS_MAX)
      .map((p) => ({
        initial: p.inquilinoNombre.charAt(0).toUpperCase(),
        name: p.inquilinoNombre,
        detail: `HAB. ${p.habitacionNumero} · ${periodoLabel(p.periodo)}`,
        amount: formatMoney(p.monto),
        status: p.vencido ? 'VENCIDO' : 'PENDIENTE',
      }))
  );

  /** Resumen para lectores de pantalla del gráfico de líneas. */
  readonly chartResumen = computed(
    () =>
      'Ingresos y gastos de los últimos meses. ' +
      this.months.map((m, i) => `${m}: ingresos ${formatMoney(this.ingresosSerie()[i])}, gastos ${formatMoney(this.gastosSerie()[i])}`).join('; ')
  );

  constructor(
    private readonly pagosService: PagosService,
    private readonly gastosService: GastosService,
    private readonly habitacionesService: HabitacionesService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      pagos: this.pagosService.getAll(),
      gastos: this.gastosService.getAll(),
      habitaciones: this.habitacionesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.pagos.set(res.pagos.data ?? []);
        this.gastos.set(res.gastos.data ?? []);
        this.habitaciones.set(res.habitaciones.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  go(ruta: string): void {
    this.router.navigateByUrl(ruta);
  }

  buildLinePoints(serie: number[]): string {
    const max = Math.max(1, ...this.ingresosSerie(), ...this.gastosSerie());
    const width = 600;
    const height = 220;
    const step = width / (serie.length - 1);
    return serie
      .map((value, i) => {
        const x = i * step;
        const y = height - (value / max) * height;
        return `${x},${y}`;
      })
      .join(' ');
  }
}

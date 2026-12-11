import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PagosService } from '../../../../core/services/pagos.service';
import { GastosService } from '../../../../core/services/gastos.service';
import { HabitacionesService } from '../../../../core/services/habitaciones.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { Pago, periodoLabel } from '../../../../core/models/pago.model';
import { Gasto, categoriaLabel } from '../../../../core/models/gasto.model';
import { EstadoHabitacion, Habitacion, estadoHabitacionLabel } from '../../../../core/models/habitacion.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate, formatMoney, ultimosMeses } from '../../../../core/utils/format';

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** Orden fijo de los estados: cada uno conserva siempre su color. */
const ESTADOS_ORDEN: EstadoHabitacion[] = ['OCUPADA', 'DISPONIBLE', 'RESERVADA', 'MANTENIMIENTO'];

/** Un bloque de la barra de estados solo imprime su porcentaje si le cabe con holgura. */
const PCT_MIN_ETIQUETA = 12;

interface Mes {
  clave: string;
  corto: string;
  largo: string;
  ingresos: number;
  gastos: number;
  utilidad: number;
}

/** Paso "redondo" (1, 2, 2.5, 5 × 10^k) igual o mayor que el valor pedido. */
function pasoRedondo(valor: number): number {
  if (valor <= 0) return 25;
  const exp = 10 ** Math.floor(Math.log10(valor));
  const f = valor / exp;
  const mult = [1, 2, 2.5, 5, 10].find((m) => f <= m) ?? 10;
  return mult * exp;
}

function compacto(valor: number): string {
  if (valor >= 10_000) return `${Math.round(valor / 1000)}K`;
  if (valor >= 1_000) return `${(valor / 1000).toFixed(1).replace('.0', '')}K`;
  return String(Math.round(valor));
}

@Component({
  selector: 'app-admin-reportes',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class AdminReportes implements OnInit {
  readonly formatMoney = formatMoney;
  readonly formatDate = formatDate;
  readonly periodoLabel = periodoLabel;
  readonly compacto = compacto;

  readonly rangos = [
    { value: 3, label: 'Últimos 3 meses' },
    { value: 6, label: 'Últimos 6 meses' },
    { value: 12, label: 'Últimos 12 meses' },
  ];

  loading = signal(true);
  loadError = signal<string | null>(null);
  pagos = signal<Pago[]>([]);
  gastos = signal<Gasto[]>([]);
  habitaciones = signal<Habitacion[]>([]);
  propiedades = signal<Propiedad[]>([]);

  propiedadFilter = signal('todas');
  rango = signal(6);
  verTabla = signal(false);

  // ---------- Datos filtrados por propiedad ----------
  private readonly pagosF = computed(() => this.porPropiedad(this.pagos()));
  private readonly gastosF = computed(() => this.porPropiedad(this.gastos()));
  private readonly habitacionesF = computed(() => this.porPropiedad(this.habitaciones()));

  private porPropiedad<T extends { propiedadId: number }>(lista: T[]): T[] {
    const prop = this.propiedadFilter();
    return prop === 'todas' ? lista : lista.filter((x) => String(x.propiedadId) === prop);
  }

  // ---------- Ingresos y gastos por mes ----------
  readonly meses = computed<Mes[]>(() =>
    ultimosMeses(this.rango()).map((clave) => {
      const [y, m] = clave.split('-');
      // El ingreso cuenta en el mes en que se cobró; si no hubiera fecha, en el mes cobrado.
      const ingresos = this.pagosF()
        .filter((p) => p.estado === 'PAGADO' && (p.fechaPago ?? p.periodo).startsWith(clave))
        .reduce((s, p) => s + p.monto, 0);
      const gastos = this.gastosF()
        .filter((g) => g.fecha.startsWith(clave))
        .reduce((s, g) => s + g.monto, 0);
      return {
        clave,
        corto: MESES_CORTOS[Number(m) - 1],
        largo: periodoLabel(`${clave}-01`),
        ingresos,
        gastos,
        utilidad: ingresos - gastos,
      };
    })
  );

  readonly totales = computed(() => {
    const ingresos = this.meses().reduce((s, m) => s + m.ingresos, 0);
    const gastos = this.meses().reduce((s, m) => s + m.gastos, 0);
    return { ingresos, gastos, utilidad: ingresos - gastos };
  });

  /** Lo que los inquilinos deben hoy (no depende del rango de meses). */
  readonly vencido = computed(() =>
    this.pagosF().filter((p) => p.vencido).reduce((s, p) => s + p.monto, 0)
  );

  readonly ocupacion = computed(() => {
    const total = this.habitacionesF().length;
    const ocupadas = this.habitacionesF().filter((h) => h.estado === 'OCUPADA').length;
    return { total, ocupadas, pct: total ? Math.round((ocupadas / total) * 100) : 0 };
  });

  // ---------- Eje del gráfico de columnas ----------
  readonly eje = computed(() => {
    const max = Math.max(0, ...this.meses().flatMap((m) => [m.ingresos, m.gastos]));
    const paso = pasoRedondo(max / 4);
    const tope = paso * 4;
    // Un solo estilo por eje: completo hasta 10,000; compacto desde ahí.
    const fmt = (v: number) => (tope >= 10_000 ? compacto(v) : v.toLocaleString('es-PE'));
    return { tope, ticks: [0, 1, 2, 3, 4].map((i) => ({ valor: i * paso, texto: fmt(i * paso) })) };
  });

  alto(valor: number): number {
    const tope = this.eje().tope;
    return tope > 0 ? (valor / tope) * 100 : 0;
  }

  /** El último mes lleva el valor escrito sobre la barra; el resto se lee por eje, hover o tabla. */
  esUltimo(mes: Mes): boolean {
    const lista = this.meses();
    return lista[lista.length - 1].clave === mes.clave;
  }

  // ---------- Gastos por categoría (barras ordenadas, un solo color) ----------
  readonly categorias = computed(() => {
    const claves = new Set(this.meses().map((m) => m.clave));
    const porCat = new Map<Gasto['categoria'], number>();
    for (const g of this.gastosF()) {
      if (claves.has(g.fecha.slice(0, 7))) porCat.set(g.categoria, (porCat.get(g.categoria) ?? 0) + g.monto);
    }
    const filas = [...porCat.entries()].sort((a, b) => b[1] - a[1]);
    const total = filas.reduce((s, [, v]) => s + v, 0);
    const mayor = filas[0]?.[1] ?? 0;
    return filas.map(([cat, valor]) => ({
      etiqueta: categoriaLabel(cat),
      valor,
      pct: total ? Math.round((valor / total) * 100) : 0,
      ancho: mayor ? (valor / mayor) * 100 : 0,
    }));
  });

  // ---------- Morosidad ----------
  readonly morosos = computed(() => {
    const porInquilino = new Map<number, { nombre: string; lugar: string; meses: string[]; monto: number }>();
    for (const p of this.pagosF().filter((x) => x.vencido)) {
      const fila = porInquilino.get(p.inquilinoId) ?? {
        nombre: p.inquilinoNombre,
        lugar: `${p.propiedadNombre} · Hab. ${p.habitacionNumero}`,
        meses: [],
        monto: 0,
      };
      fila.meses.push(p.periodo);
      fila.monto += p.monto;
      porInquilino.set(p.inquilinoId, fila);
    }
    return [...porInquilino.values()]
      .map((f) => ({ ...f, meses: f.meses.sort() }))
      .sort((a, b) => b.monto - a.monto);
  });

  // ---------- Habitaciones por estado (barra segmentada) ----------
  readonly estados = computed(() => {
    const total = this.habitacionesF().length;
    return ESTADOS_ORDEN.map((estado) => {
      const valor = this.habitacionesF().filter((h) => h.estado === estado).length;
      const pct = total ? Math.round((valor / total) * 100) : 0;
      return { estado, etiqueta: estadoHabitacionLabel(estado), valor, pct, conEtiqueta: pct >= PCT_MIN_ETIQUETA };
    }).filter((e) => e.valor > 0);
  });

  readonly estadosResumen = computed(() =>
    this.estados().map((e) => `${e.etiqueta}: ${e.valor} (${e.pct}%)`).join('; ')
  );

  constructor(
    private readonly pagosService: PagosService,
    private readonly gastosService: GastosService,
    private readonly habitacionesService: HabitacionesService,
    private readonly propiedadesService: PropiedadesService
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
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.pagos.set(res.pagos.data ?? []);
        this.gastos.set(res.gastos.data ?? []);
        this.habitaciones.set(res.habitaciones.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }
}

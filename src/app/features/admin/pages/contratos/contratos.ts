import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ContratosService } from '../../../../core/services/contratos.service';
import { PropiedadesService } from '../../../../core/services/propiedades.service';
import { Contrato, EstadoContrato, PLAZOS_CONTRATO } from '../../../../core/models/contrato.model';
import { Propiedad } from '../../../../core/models/propiedad.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { diasHasta, formatDate, formatMoney } from '../../../../core/utils/format';
import { Pager } from '../../../../core/utils/pager';
import { Pagination } from '../../../../shared/components/pagination/pagination';

type EstadoVista = 'TODOS' | EstadoContrato;

const ESTADO_LABEL: Record<EstadoContrato, string> = {
  ACTIVO: 'Activo',
  FINALIZADO: 'Finalizado',
  RESCINDIDO: 'Rescindido',
};

@Component({
  selector: 'app-admin-contratos',
  standalone: true,
  imports: [FormsModule, Pagination],
  templateUrl: './contratos.html',
  styleUrl: './contratos.css',
})
export class AdminContratos implements OnInit {
  readonly formatDate = formatDate;
  readonly formatMoney = formatMoney;
  readonly estadoLabel = (e: EstadoContrato) => ESTADO_LABEL[e];
  readonly plazoLabel = (p: Contrato['plazo']) => PLAZOS_CONTRATO.find((x) => x.value === p)?.label ?? p;

  loading = signal(true);
  loadError = signal<string | null>(null);
  contratos = signal<Contrato[]>([]);
  propiedades = signal<Propiedad[]>([]);

  search = signal('');
  propiedadFilter = signal('todas');
  estadoFilter = signal<EstadoVista>('TODOS');

  readonly activos = computed(() => this.contratos().filter((c) => c.estado === 'ACTIVO').length);

  /** Contratos activos que vencen en los próximos 30 días (o ya vencieron sin finalizarse). */
  readonly porVencer = computed(
    () => this.contratos().filter((c) => c.estado === 'ACTIVO' && diasHasta(c.fechaFin) <= 30).length
  );

  /** Activos primero (los que vencen antes, arriba); luego el historial, del más reciente al más antiguo. */
  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const prop = this.propiedadFilter();
    const estado = this.estadoFilter();
    return this.contratos()
      .filter((c) => {
        const matchesText = !term || (c.inquilinoNombre ?? '').toLowerCase().includes(term);
        const matchesProp = prop === 'todas' || String(c.propiedadId) === prop;
        const matchesEstado = estado === 'TODOS' || c.estado === estado;
        return matchesText && matchesProp && matchesEstado;
      })
      .sort((a, b) => {
        if (a.estado === 'ACTIVO' && b.estado !== 'ACTIVO') return -1;
        if (a.estado !== 'ACTIVO' && b.estado === 'ACTIVO') return 1;
        return a.estado === 'ACTIVO' ? a.fechaFin.localeCompare(b.fechaFin) : b.fechaInicio.localeCompare(a.fechaInicio);
      });
  });

  readonly pager = new Pager(() => this.filtered());

  constructor(
    private readonly contratosService: ContratosService,
    private readonly propiedadesService: PropiedadesService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      contratos: this.contratosService.getAll(),
      propiedades: this.propiedadesService.getAll(),
    }).subscribe({
      next: (res) => {
        this.contratos.set(res.contratos.data ?? []);
        this.propiedades.set(res.propiedades.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  /** Aviso de vigencia solo para contratos activos próximos a vencer o ya vencidos. */
  aviso(c: Contrato): { texto: string; vencido: boolean } | null {
    if (c.estado !== 'ACTIVO') return null;
    const dias = diasHasta(c.fechaFin);
    if (dias < 0) return { texto: `Venció hace ${-dias} ${-dias === 1 ? 'día' : 'días'}`, vencido: true };
    if (dias === 0) return { texto: 'Vence hoy', vencido: true };
    if (dias <= 30) return { texto: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`, vencido: false };
    return null;
  }
}

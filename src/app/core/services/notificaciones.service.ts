import { Injectable, computed, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { PagosService } from './pagos.service';
import { ContratosService } from './contratos.service';
import { MantenimientoService } from './mantenimiento.service';
import { Notificacion, NotificacionTipo } from '../models/notificacion.model';
import { periodoLabel } from '../models/pago.model';
import { diasHasta, formatDate, formatMoney } from '../utils/format';

const LEIDAS_KEY = 'af_notif_leidas';
const PREFS_KEY = 'af_notif_prefs';
/** Para no repetir las consultas en cada navegación. */
const REFRESCO_MIN_MS = 15_000;
const DIAS_AVISO_PAGO = 3;
const DIAS_AVISO_CONTRATO = 30;
const DIAS_CRITICO_CONTRATO = 7;

type Base = Omit<Notificacion, 'leida'>;

/**
 * Notificaciones del propietario, calculadas al vuelo con sus pagos, contratos y
 * tickets (no hay tabla en el servidor). Las que ya abrió se recuerdan en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly base = signal<Base[]>([]);
  private readonly leidas = signal<ReadonlySet<string>>(this.cargarLeidas());
  private ultimoRefresco = 0;

  readonly loading = signal(false);

  /** Qué tipos de aviso quiere recibir (se elige en Configuración). */
  readonly preferencias = signal<Record<NotificacionTipo, boolean>>(this.cargarPreferencias());

  readonly items = computed<Notificacion[]>(() =>
    this.base()
      .filter((n) => this.preferencias()[n.tipo])
      .map((n) => ({ ...n, leida: this.leidas().has(n.id) }))
  );

  readonly noLeidas = computed(() => this.items().filter((n) => !n.leida).length);

  constructor(
    private readonly pagosService: PagosService,
    private readonly contratosService: ContratosService,
    private readonly mantenimientoService: MantenimientoService
  ) {}

  /** Vuelve a consultar. Sin "force" se omite si se hizo hace pocos segundos. */
  refresh(force = false): void {
    const ahora = Date.now();
    if (this.loading() || (!force && ahora - this.ultimoRefresco < REFRESCO_MIN_MS)) return;

    this.loading.set(true);
    this.ultimoRefresco = ahora;

    // Si una consulta falla, las demás siguen mostrando sus avisos.
    forkJoin({
      pagos: this.pagosService.getAll({ estado: 'PENDIENTE' }).pipe(catchError(() => of(null))),
      contratos: this.contratosService.getAll({ estado: 'ACTIVO' }).pipe(catchError(() => of(null))),
      tickets: this.mantenimientoService.getAll().pipe(catchError(() => of(null))),
    }).subscribe((res) => {
      const lista: Base[] = [];

      for (const p of res.pagos?.data ?? []) {
        if (p.vencido) {
          lista.push({
            id: `pago-${p.id}`,
            tipo: 'pago',
            nivel: 'critico',
            titulo: 'Pago vencido',
            detalle: `${p.inquilinoNombre} · ${periodoLabel(p.periodo)} · ${formatMoney(p.monto)} (venció el ${formatDate(p.fechaVencimiento)})`,
            ruta: '/admin/pagos',
          });
        } else if (diasHasta(p.fechaVencimiento) <= DIAS_AVISO_PAGO) {
          lista.push({
            id: `pago-${p.id}`,
            tipo: 'pago',
            nivel: 'aviso',
            titulo: 'Pago por vencer',
            detalle: `${p.inquilinoNombre} · ${formatMoney(p.monto)} vence el ${formatDate(p.fechaVencimiento)}`,
            ruta: '/admin/pagos',
          });
        }
      }

      for (const c of res.contratos?.data ?? []) {
        const dias = diasHasta(c.fechaFin);
        if (dias > DIAS_AVISO_CONTRATO) continue;
        lista.push({
          id: `contrato-${c.id}`,
          tipo: 'contrato',
          nivel: dias <= DIAS_CRITICO_CONTRATO ? 'critico' : 'aviso',
          titulo: dias < 0 ? 'Contrato vencido' : 'Contrato por vencer',
          detalle: `${c.inquilinoNombre ?? 'Inquilino'} · Hab. ${c.habitacionNumero ?? ''} · ${dias < 0 ? 'venció' : 'vence'} el ${formatDate(c.fechaFin)}`,
          ruta: '/admin/contratos',
        });
      }

      for (const t of res.tickets?.data ?? []) {
        if (t.estado !== 'ABIERTO' && t.estado !== 'EN_PROCESO') continue;
        if (t.prioridad !== 'URGENTE' && t.prioridad !== 'ALTA') continue;
        lista.push({
          id: `ticket-${t.id}`,
          tipo: 'mantenimiento',
          nivel: t.prioridad === 'URGENTE' ? 'critico' : 'aviso',
          titulo: t.prioridad === 'URGENTE' ? 'Mantenimiento urgente' : 'Mantenimiento prioritario',
          detalle: `${t.problema} · ${t.propiedadNombre} · Hab. ${t.habitacionNumero}`,
          ruta: '/admin/mantenimiento',
        });
      }

      // Primero lo crítico; dentro de cada nivel se conserva el orden por tipo.
      lista.sort((a, b) => Number(b.nivel === 'critico') - Number(a.nivel === 'critico'));

      this.base.set(lista);
      this.loading.set(false);
    });
  }

  marcarLeida(id: string): void {
    if (this.leidas().has(id)) return;
    this.guardarLeidas(new Set([...this.leidas(), id]));
  }

  marcarTodasLeidas(): void {
    this.guardarLeidas(new Set([...this.leidas(), ...this.base().map((n) => n.id)]));
  }

  setPreferencia(tipo: NotificacionTipo, activo: boolean): void {
    const prefs = { ...this.preferencias(), [tipo]: activo };
    this.preferencias.set(prefs);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Sin almacenamiento: vale mientras la página siga abierta.
    }
  }

  /** Vuelve a mostrar como nuevos los avisos que ya se habían abierto. */
  restablecerLeidas(): void {
    this.guardarLeidas(new Set());
  }

  private cargarPreferencias(): Record<NotificacionTipo, boolean> {
    const todas: Record<NotificacionTipo, boolean> = { pago: true, contrato: true, mantenimiento: true };
    try {
      const guardadas = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Record<NotificacionTipo, unknown>>;
      for (const tipo of Object.keys(todas) as NotificacionTipo[]) {
        if (typeof guardadas[tipo] === 'boolean') todas[tipo] = guardadas[tipo];
      }
    } catch {
      // Datos ilegibles: se usan los valores por defecto.
    }
    return todas;
  }

  private guardarLeidas(ids: Set<string>): void {
    this.leidas.set(ids);
    try {
      localStorage.setItem(LEIDAS_KEY, JSON.stringify([...ids]));
    } catch {
      // Sin almacenamiento: se recuerdan solo mientras la página siga abierta.
    }
  }

  private cargarLeidas(): ReadonlySet<string> {
    try {
      const raw = localStorage.getItem(LEIDAS_KEY);
      const ids: unknown = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  }
}

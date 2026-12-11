import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { SoporteService } from '../../../../core/services/soporte.service';
import { ToastService } from '../../../../core/services/toast.service';
import { SoporteEstado, SoporteTicket, prioridadSoporteLabel } from '../../../../core/models/soporte.model';
import { apiErrorMessage } from '../../../../core/utils/api-error';
import { formatDate } from '../../../../core/utils/format';

const RESPUESTA_MAX = 2000;

@Component({
  selector: 'app-super-admin-soporte',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './soporte.html',
  styleUrl: './soporte.css',
})
export class SuperAdminSoporte implements OnInit {
  readonly formatDate = formatDate;
  readonly prioridadLabel = prioridadSoporteLabel;
  readonly respuestaMax = RESPUESTA_MAX;

  loading = signal(true);
  loadError = signal<string | null>(null);
  tickets = signal<SoporteTicket[]>([]);

  statusFilter = signal<'Todos' | SoporteEstado>('ABIERTO');

  readonly filteredTickets = computed(() => {
    const status = this.statusFilter();
    return this.tickets().filter((t) => status === 'Todos' || t.estado === status);
  });

  readonly openCount = computed(() => this.tickets().filter((t) => t.estado === 'ABIERTO').length);

  constructor(
    private readonly soporte: SoporteService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.soporte.getAll().subscribe({
      next: (res) => {
        this.tickets.set(res.data ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err));
      },
    });
  }

  // ---------- Responder ----------
  /** Ticket cuya caja de respuesta está abierta. */
  replyingId = signal<number | null>(null);
  replyText = signal('');
  savingIds = signal<ReadonlySet<number>>(new Set());

  startReply(t: SoporteTicket): void {
    this.replyingId.set(t.id);
    this.replyText.set(t.respuesta ?? '');
  }

  cancelReply(): void {
    this.replyingId.set(null);
  }

  /** Envía la respuesta; con "resolver" además cierra el ticket. */
  sendReply(t: SoporteTicket, resolver: boolean): void {
    const respuesta = this.replyText().trim();
    if (!respuesta || this.savingIds().has(t.id)) return;

    this.actualizar(t, { respuesta, estado: resolver ? 'RESUELTO' : null }, 'Respuesta enviada.');
  }

  toggleEstado(t: SoporteTicket): void {
    this.actualizar(t, { respuesta: null, estado: t.estado === 'ABIERTO' ? 'RESUELTO' : 'ABIERTO' });
  }

  private actualizar(
    t: SoporteTicket,
    payload: { respuesta: string | null; estado: SoporteEstado | null },
    mensajeOk?: string
  ): void {
    this.setSaving(t.id, true);

    this.soporte.responder(t.id, payload).subscribe({
      next: (res) => {
        this.setSaving(t.id, false);
        this.tickets.update((list) => list.map((x) => (x.id === t.id ? res.data : x)));
        this.replyingId.set(null);
        this.toast.success(mensajeOk ?? res.message ?? 'Ticket actualizado.');
        this.soporte.refrescarAbiertos();
      },
      error: (err) => {
        this.setSaving(t.id, false);
        if (err instanceof HttpErrorResponse && err.status === 404) this.load();
        if (!(err instanceof HttpErrorResponse && err.status === 401)) this.toast.error(apiErrorMessage(err));
      },
    });
  }

  private setSaving(id: number, on: boolean): void {
    this.savingIds.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}

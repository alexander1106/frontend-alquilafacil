import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { SoporteEstado, SoporteRequest, SoporteRespuestaRequest, SoporteTicket } from '../models/soporte.model';

/** El propietario crea y ve las suyas; el SUPERADMIN ve todas y responde. */
@Injectable({ providedIn: 'root' })
export class SoporteService {
  private readonly baseUrl = `${environment.apiUrl}/soporte`;

  /** Tickets abiertos (para el contador del menú del SUPERADMIN). Se actualiza con refrescarAbiertos(). */
  readonly abiertos = signal(0);

  constructor(private readonly http: HttpClient) {}

  refrescarAbiertos(): void {
    this.getAll('ABIERTO').subscribe({
      next: (res) => this.abiertos.set((res.data ?? []).length),
      error: () => {
        // El contador no es crítico: si falla, se conserva el último valor.
      },
    });
  }

  getAll(estado?: SoporteEstado): Observable<ApiResponse<SoporteTicket[]>> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    return this.http.get<ApiResponse<SoporteTicket[]>>(this.baseUrl, { params });
  }

  create(payload: SoporteRequest): Observable<ApiResponse<SoporteTicket>> {
    return this.http.post<ApiResponse<SoporteTicket>>(this.baseUrl, payload);
  }

  /** Solo SUPERADMIN. */
  responder(id: number, payload: SoporteRespuestaRequest): Observable<ApiResponse<SoporteTicket>> {
    return this.http.put<ApiResponse<SoporteTicket>>(`${this.baseUrl}/${id}`, payload);
  }
}

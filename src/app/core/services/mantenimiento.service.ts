import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Ticket, TicketCreateRequest, TicketFiltros, TicketUpdateRequest } from '../models/ticket.model';

@Injectable({ providedIn: 'root' })
export class MantenimientoService {
  private readonly baseUrl = `${environment.apiUrl}/mantenimiento`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: TicketFiltros = {}): Observable<ApiResponse<Ticket[]>> {
    let params = new HttpParams();
    if (filtros.propiedadId !== undefined) params = params.set('propiedadId', filtros.propiedadId);
    if (filtros.habitacionId !== undefined) params = params.set('habitacionId', filtros.habitacionId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    if (filtros.prioridad) params = params.set('prioridad', filtros.prioridad);
    return this.http.get<ApiResponse<Ticket[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Ticket>> {
    return this.http.get<ApiResponse<Ticket>>(`${this.baseUrl}/${id}`);
  }

  create(payload: TicketCreateRequest): Observable<ApiResponse<Ticket>> {
    return this.http.post<ApiResponse<Ticket>>(this.baseUrl, payload);
  }

  update(id: number, payload: TicketUpdateRequest): Observable<ApiResponse<Ticket>> {
    return this.http.put<ApiResponse<Ticket>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

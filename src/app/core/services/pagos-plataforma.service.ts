import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { PagoPlataforma, PagoPlataformaFiltros, PagoPlataformaRequest } from '../models/pago-plataforma.model';

/** Todos los métodos requieren rol SUPERADMIN; el backend responde 403 para ADMINISTRADOR. */
@Injectable({ providedIn: 'root' })
export class PagosPlataformaService {
  private readonly baseUrl = `${environment.apiUrl}/pagos-plataforma`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: PagoPlataformaFiltros = {}): Observable<ApiResponse<PagoPlataforma[]>> {
    let params = new HttpParams();
    if (filtros.propietarioId !== undefined) params = params.set('propietarioId', filtros.propietarioId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<ApiResponse<PagoPlataforma[]>>(this.baseUrl, { params });
  }

  create(payload: PagoPlataformaRequest): Observable<ApiResponse<PagoPlataforma>> {
    return this.http.post<ApiResponse<PagoPlataforma>>(this.baseUrl, payload);
  }

  update(id: number, payload: PagoPlataformaRequest): Observable<ApiResponse<PagoPlataforma>> {
    return this.http.put<ApiResponse<PagoPlataforma>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Pago, PagoFiltros, PagoRequest } from '../models/pago.model';

@Injectable({ providedIn: 'root' })
export class PagosService {
  private readonly baseUrl = `${environment.apiUrl}/pagos`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: PagoFiltros = {}): Observable<ApiResponse<Pago[]>> {
    let params = new HttpParams();
    if (filtros.propiedadId !== undefined) params = params.set('propiedadId', filtros.propiedadId);
    if (filtros.inquilinoId !== undefined) params = params.set('inquilinoId', filtros.inquilinoId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<ApiResponse<Pago[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Pago>> {
    return this.http.get<ApiResponse<Pago>>(`${this.baseUrl}/${id}`);
  }

  create(payload: PagoRequest): Observable<ApiResponse<Pago>> {
    return this.http.post<ApiResponse<Pago>>(this.baseUrl, payload);
  }

  update(id: number, payload: PagoRequest): Observable<ApiResponse<Pago>> {
    return this.http.put<ApiResponse<Pago>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

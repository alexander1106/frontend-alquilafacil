import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Gasto, GastoFiltros, GastoRequest } from '../models/gasto.model';

@Injectable({ providedIn: 'root' })
export class GastosService {
  private readonly baseUrl = `${environment.apiUrl}/gastos`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: GastoFiltros = {}): Observable<ApiResponse<Gasto[]>> {
    let params = new HttpParams();
    if (filtros.propiedadId !== undefined) params = params.set('propiedadId', filtros.propiedadId);
    if (filtros.categoria) params = params.set('categoria', filtros.categoria);
    return this.http.get<ApiResponse<Gasto[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Gasto>> {
    return this.http.get<ApiResponse<Gasto>>(`${this.baseUrl}/${id}`);
  }

  create(payload: GastoRequest): Observable<ApiResponse<Gasto>> {
    return this.http.post<ApiResponse<Gasto>>(this.baseUrl, payload);
  }

  update(id: number, payload: GastoRequest): Observable<ApiResponse<Gasto>> {
    return this.http.put<ApiResponse<Gasto>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Inquilino, InquilinoFiltros, InquilinoRequest } from '../models/inquilino.model';

@Injectable({ providedIn: 'root' })
export class InquilinosService {
  private readonly baseUrl = `${environment.apiUrl}/inquilinos`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: InquilinoFiltros = {}): Observable<ApiResponse<Inquilino[]>> {
    let params = new HttpParams();
    if (filtros.propiedadId !== undefined) params = params.set('propiedadId', filtros.propiedadId);
    if (filtros.habitacionId !== undefined) params = params.set('habitacionId', filtros.habitacionId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<ApiResponse<Inquilino[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Inquilino>> {
    return this.http.get<ApiResponse<Inquilino>>(`${this.baseUrl}/${id}`);
  }

  create(payload: InquilinoRequest): Observable<ApiResponse<Inquilino>> {
    return this.http.post<ApiResponse<Inquilino>>(this.baseUrl, payload);
  }

  update(id: number, payload: InquilinoRequest): Observable<ApiResponse<Inquilino>> {
    return this.http.put<ApiResponse<Inquilino>>(`${this.baseUrl}/${id}`, payload);
  }

  /** fechaSalida "AAAA-MM-DD" es opcional: si se omite, el backend usa hoy. */
  retirar(id: number, fechaSalida?: string | null): Observable<ApiResponse<Inquilino>> {
    const body = fechaSalida ? { fechaSalida } : {};
    return this.http.post<ApiResponse<Inquilino>>(`${this.baseUrl}/${id}/retirar`, body);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Contrato, EstadoContrato } from '../models/contrato.model';

export interface ContratoFiltros {
  inquilinoId?: number;
  habitacionId?: number;
  propiedadId?: number;
  estado?: EstadoContrato;
}

@Injectable({ providedIn: 'root' })
export class ContratosService {
  private readonly baseUrl = `${environment.apiUrl}/contratos`;

  constructor(private readonly http: HttpClient) {}

  getAll(filtros: ContratoFiltros = {}): Observable<ApiResponse<Contrato[]>> {
    let params = new HttpParams();
    if (filtros.inquilinoId !== undefined) params = params.set('inquilinoId', filtros.inquilinoId);
    if (filtros.habitacionId !== undefined) params = params.set('habitacionId', filtros.habitacionId);
    if (filtros.propiedadId !== undefined) params = params.set('propiedadId', filtros.propiedadId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<ApiResponse<Contrato[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Contrato>> {
    return this.http.get<ApiResponse<Contrato>>(`${this.baseUrl}/${id}`);
  }
}

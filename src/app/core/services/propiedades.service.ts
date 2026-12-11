import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Propiedad, PropiedadRequest } from '../models/propiedad.model';

/**
 * SUPERADMIN ve/gestiona todas las propiedades; ADMINISTRADOR solo las suyas.
 * El backend filtra automáticamente por el token — el frontend no debe filtrar nada.
 */
@Injectable({ providedIn: 'root' })
export class PropiedadesService {
  private readonly baseUrl = `${environment.apiUrl}/propiedades`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<ApiResponse<Propiedad[]>> {
    return this.http.get<ApiResponse<Propiedad[]>>(this.baseUrl);
  }

  getById(id: number): Observable<ApiResponse<Propiedad>> {
    return this.http.get<ApiResponse<Propiedad>>(`${this.baseUrl}/${id}`);
  }

  create(payload: PropiedadRequest): Observable<ApiResponse<Propiedad>> {
    return this.http.post<ApiResponse<Propiedad>>(this.baseUrl, payload);
  }

  update(id: number, payload: PropiedadRequest): Observable<ApiResponse<Propiedad>> {
    return this.http.put<ApiResponse<Propiedad>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { PropietarioRequest, PropietarioResponse } from '../models/propietario.model';

/** Todos los métodos requieren rol SUPERADMIN; el backend responde 403 para ADMINISTRADOR. */
@Injectable({ providedIn: 'root' })
export class PropietariosService {
  private readonly baseUrl = `${environment.apiUrl}/propietarios`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<ApiResponse<PropietarioResponse[]>> {
    return this.http.get<ApiResponse<PropietarioResponse[]>>(this.baseUrl);
  }

  getById(id: number): Observable<ApiResponse<PropietarioResponse>> {
    return this.http.get<ApiResponse<PropietarioResponse>>(`${this.baseUrl}/${id}`);
  }

  create(payload: PropietarioRequest): Observable<ApiResponse<PropietarioResponse>> {
    return this.http.post<ApiResponse<PropietarioResponse>>(this.baseUrl, payload);
  }

  update(id: number, payload: PropietarioRequest): Observable<ApiResponse<PropietarioResponse>> {
    return this.http.put<ApiResponse<PropietarioResponse>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

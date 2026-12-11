import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Ciudad, CiudadRequest } from '../models/ciudad.model';

@Injectable({ providedIn: 'root' })
export class CiudadesService {
  private readonly baseUrl = `${environment.apiUrl}/ciudades`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<ApiResponse<Ciudad[]>> {
    return this.http.get<ApiResponse<Ciudad[]>>(this.baseUrl);
  }

  getById(id: number): Observable<ApiResponse<Ciudad>> {
    return this.http.get<ApiResponse<Ciudad>>(`${this.baseUrl}/${id}`);
  }

  create(payload: CiudadRequest): Observable<ApiResponse<Ciudad>> {
    return this.http.post<ApiResponse<Ciudad>>(this.baseUrl, payload);
  }

  update(id: number, payload: CiudadRequest): Observable<ApiResponse<Ciudad>> {
    return this.http.put<ApiResponse<Ciudad>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

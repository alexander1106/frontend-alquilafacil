import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { FotoUploadResponse, Habitacion, HabitacionRequest } from '../models/habitacion.model';

@Injectable({ providedIn: 'root' })
export class HabitacionesService {
  private readonly baseUrl = `${environment.apiUrl}/habitaciones`;

  constructor(private readonly http: HttpClient) {}

  getAll(propiedadId?: number): Observable<ApiResponse<Habitacion[]>> {
    let params = new HttpParams();
    if (propiedadId !== undefined) params = params.set('propiedadId', propiedadId);
    return this.http.get<ApiResponse<Habitacion[]>>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ApiResponse<Habitacion>> {
    return this.http.get<ApiResponse<Habitacion>>(`${this.baseUrl}/${id}`);
  }

  create(payload: HabitacionRequest): Observable<ApiResponse<Habitacion>> {
    return this.http.post<ApiResponse<Habitacion>>(this.baseUrl, payload);
  }

  update(id: number, payload: HabitacionRequest): Observable<ApiResponse<Habitacion>> {
    return this.http.put<ApiResponse<Habitacion>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }

  /**
   * Sube una imagen (multipart/form-data, campo "archivo"). Emite eventos de progreso.
   * No se fija Content-Type a mano: el navegador agrega el boundary.
   */
  uploadFoto(file: File): Observable<HttpEvent<ApiResponse<FotoUploadResponse>>> {
    const body = new FormData();
    body.append('archivo', file);
    return this.http.post<ApiResponse<FotoUploadResponse>>(`${this.baseUrl}/fotos`, body, {
      observe: 'events',
      reportProgress: true,
    });
  }
}

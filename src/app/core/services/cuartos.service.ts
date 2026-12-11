import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Cuarto, CuartosFiltros, CuartosQuery } from '../models/cuarto.model';

/**
 * Catálogo público de habitaciones (GET /api/cuartos**): no requiere token.
 * El interceptor de auth solo agrega Authorization si hay una sesión activa; estos
 * endpoints funcionan igual con o sin ese header, así que no hace falta nada especial aquí.
 */
@Injectable({ providedIn: 'root' })
export class CuartosService {
  private readonly baseUrl = `${environment.apiUrl}/cuartos`;

  constructor(private readonly http: HttpClient) {}

  getAll(query: CuartosQuery): Observable<ApiResponse<Cuarto[]>> {
    let params = new HttpParams();
    if (query.ciudadId != null) params = params.set('ciudadId', query.ciudadId);
    if (query.tipo) params = params.set('tipo', query.tipo);
    if (query.precioMax != null) params = params.set('precioMax', query.precioMax);
    if (query.q) params = params.set('q', query.q);
    if (query.soloDisponibles != null) params = params.set('soloDisponibles', query.soloDisponibles);
    return this.http.get<ApiResponse<Cuarto[]>>(this.baseUrl, { params });
  }

  getFiltros(): Observable<ApiResponse<CuartosFiltros>> {
    return this.http.get<ApiResponse<CuartosFiltros>>(`${this.baseUrl}/filtros`);
  }

  getById(id: number): Observable<ApiResponse<Cuarto>> {
    return this.http.get<ApiResponse<Cuarto>>(`${this.baseUrl}/${id}`);
  }
}

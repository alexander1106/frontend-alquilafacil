import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';

export interface DemoEstado {
  /** app.demo.enabled: si el botón "Demo Directa" funciona. */
  habilitada: boolean;
  usuario: string;
  /** Si la cuenta demo existe en la base de datos. */
  creada: boolean;
}

/** Solo SUPERADMIN. */
@Injectable({ providedIn: 'root' })
export class DemoAdminService {
  private readonly baseUrl = `${environment.apiUrl}/demo`;

  constructor(private readonly http: HttpClient) {}

  estado(): Observable<ApiResponse<DemoEstado>> {
    return this.http.get<ApiResponse<DemoEstado>>(this.baseUrl);
  }

  /** Borra los cambios de los visitantes y deja la demo con sus datos de ejemplo. */
  reiniciar(): Observable<ApiResponse<DemoEstado>> {
    return this.http.post<ApiResponse<DemoEstado>>(`${this.baseUrl}/reiniciar`, {});
  }
}

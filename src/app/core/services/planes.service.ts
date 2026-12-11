import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';
import { Plan, PlanRequest } from '../models/plan.model';

@Injectable({ providedIn: 'root' })
export class PlanesService {
  private readonly baseUrl = `${environment.apiUrl}/planes`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<ApiResponse<Plan[]>> {
    return this.http.get<ApiResponse<Plan[]>>(this.baseUrl);
  }

  getById(id: number): Observable<ApiResponse<Plan>> {
    return this.http.get<ApiResponse<Plan>>(`${this.baseUrl}/${id}`);
  }

  create(payload: PlanRequest): Observable<ApiResponse<Plan>> {
    return this.http.post<ApiResponse<Plan>>(this.baseUrl, payload);
  }

  update(id: number, payload: PlanRequest): Observable<ApiResponse<Plan>> {
    return this.http.put<ApiResponse<Plan>>(`${this.baseUrl}/${id}`, payload);
  }

  delete(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`);
  }
}

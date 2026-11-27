import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  DireccionRecetas,
  FiltrosRecetas,
  OrdenRecetas,
  ReporteRecetas,
  RespuestaDetalleReceta,
} from '../models/receta.model';

@Injectable({ providedIn: 'root' })
export class RecetasService {
  private apiUrl = `${environment.apiUrl}/recetas`;

  constructor(private http: HttpClient) { }

  private obtenerFarmaciaActivaId(): string {
    const farmaciaActivaId = localStorage.getItem('farmaciaActivaId');
    if (farmaciaActivaId) return farmaciaActivaId;
    try {
      return JSON.parse(localStorage.getItem('user_farmacia') || 'null')?._id || '';
    } catch {
      return '';
    }
  }

  private headers(): HttpHeaders {
    const farmaciaId = this.obtenerFarmaciaActivaId();
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-auth-token': localStorage.getItem('auth_token') || '',
    };
    if (farmaciaId) h['x-farmacia-id'] = farmaciaId;

    return new HttpHeaders(h);
  }

  crear(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}`, payload, { headers: this.headers() });
  }

  // ✅ GET /api/recetas/:id
  obtenerPorId(id: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/${id}`, { headers: this.headers() });
  }

  listarReporte(
    filtros: FiltrosRecetas,
    orden: { sort: OrdenRecetas; dir: DireccionRecetas },
    pagina: { page: number; limit: number }
  ): Observable<ReporteRecetas> {
    const params = new HttpParams({ fromObject: { ...filtros, ...orden, ...pagina } });
    return this.http.get<ReporteRecetas>(`${this.apiUrl}/reporte`, { params, headers: this.headers() });
  }

  obtenerDetalleReporte(id: string): Observable<RespuestaDetalleReceta> {
    return this.http.get<RespuestaDetalleReceta>(`${this.apiUrl}/reporte/${id}`, { headers: this.headers() });
  }

}

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEventType, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, filter, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StandardResponse } from '../../../core/models/api-response.model';
import { Page } from '../../../core/models/page.model';
import {
  CookBookDetail,
  CookBookQuery,
  CookBookSummary,
  CreateCookBookPayload,
  Step,
  StepPayload,
  UploadEvent
} from '../models/cookbook.model';

/** Accès à l'API /api/v1/cookbooks. Les composants ne manipulent jamais HttpClient directement. */
@Injectable({ providedIn: 'root' })
export class CookBookService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/cookbooks`;

  /** Création multipart avec suivi de la progression de l'upload. */
  create(payload: CreateCookBookPayload, pdf: File, cover: File | null): Observable<UploadEvent<CookBookDetail>> {
    const body = new FormData();
    // La partie "data" doit être envoyée en application/json pour @RequestPart côté Spring.
    body.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    body.append('pdf', pdf, pdf.name);
    if (cover) body.append('cover', cover, cover.name);

    return this.http
      .post<StandardResponse<CookBookDetail>>(this.baseUrl, body, { observe: 'events', reportProgress: true })
      .pipe(
        filter((e) => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
        map((e): UploadEvent<CookBookDetail> => {
          if (e.type === HttpEventType.UploadProgress) {
            return { type: 'progress', percent: e.total ? Math.round((100 * e.loaded) / e.total) : 0 };
          }
          return { type: 'done', result: (e as HttpResponse<StandardResponse<CookBookDetail>>).body!.data };
        })
      );
  }

  search(query: CookBookQuery): Observable<Page<CookBookSummary>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size).set('sort', query.sort);
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.cuisine) params = params.set('cuisine', query.cuisine);
    if (query.status) params = params.set('status', query.status);

    return this.http
      .get<StandardResponse<Page<CookBookSummary>>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: string): Observable<CookBookDetail> {
    return this.http.get<StandardResponse<CookBookDetail>>(`${this.baseUrl}/${id}`).pipe(map((res) => res.data));
  }

  replaceSteps(id: string, steps: StepPayload[]): Observable<Step[]> {
    return this.http
      .put<StandardResponse<Step[]>>(`${this.baseUrl}/${id}/steps`, { steps })
      .pipe(map((res) => res.data));
  }

  uploadStepImage(id: string, stepId: string, image: File): Observable<Step> {
    const body = new FormData();
    body.append('image', image, image.name);
    return this.http
      .post<StandardResponse<Step>>(`${this.baseUrl}/${id}/steps/${stepId}/image`, body)
      .pipe(map((res) => res.data));
  }

  deleteStepImage(id: string, stepId: string): Observable<Step> {
    return this.http
      .delete<StandardResponse<Step>>(`${this.baseUrl}/${id}/steps/${stepId}/image`)
      .pipe(map((res) => res.data));
  }

  publish(id: string): Observable<CookBookDetail> {
    return this.http
      .post<StandardResponse<CookBookDetail>>(`${this.baseUrl}/${id}/publish`, null)
      .pipe(map((res) => res.data));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/pdf`, { responseType: 'blob' });
  }

  /** URL de la couverture ; `version` invalide le cache navigateur après modification. */
  coverUrl(id: string, version?: string | null): string {
    return `${this.baseUrl}/${id}/cover${version ? `?v=${encodeURIComponent(version)}` : ''}`;
  }

  stepImageUrl(id: string, stepId: string, version?: number): string {
    return `${this.baseUrl}/${id}/steps/${stepId}/image${version ? `?v=${version}` : ''}`;
  }
}

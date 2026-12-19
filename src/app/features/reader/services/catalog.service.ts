import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StandardResponse } from '../../../core/models/api-response.model';
import { Page } from '../../../core/models/page.model';
import { CookBookDetail, CookBookSummary, Cuisine, Difficulty } from '../../cookbook/models/cookbook.model';
import { Review, ReviewPayload } from '../models/review.model';

/** Cookbook publié et tous ses ingrédients (GET /catalog/pantry-index). */
export interface RecipeIngredients {
  id: string;
  title: string;
  author: string;
  description: string | null;
  cuisine: Cuisine;
  difficulty: Difficulty;
  hasCover: boolean;
  totalMinutes: number;
  ratingAverage: number | null;
  ratingCount: number;
  ingredients: string[];
}

export interface CatalogQuery {
  search?: string | null;
  cuisine?: Cuisine | null;
  page: number;
  size: number;
}

/** API lecteur /api/v1/catalog : cookbooks publiés et avis. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/catalog`;

  search(query: CatalogQuery): Observable<Page<CookBookSummary>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size).set('sort', 'createdAt,desc');
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.cuisine) params = params.set('cuisine', query.cuisine);
    return this.http
      .get<StandardResponse<Page<CookBookSummary>>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: string): Observable<CookBookDetail> {
    return this.http.get<StandardResponse<CookBookDetail>>(`${this.baseUrl}/${id}`).pipe(map((res) => res.data));
  }

  getReviews(id: string, size = 5): Observable<Page<Review>> {
    const params = new HttpParams().set('size', size).set('sort', 'createdAt,desc');
    return this.http
      .get<StandardResponse<Page<Review>>>(`${this.baseUrl}/${id}/reviews`, { params })
      .pipe(map((res) => res.data));
  }

  getMyReview(id: string): Observable<Review | null> {
    return this.http
      .get<StandardResponse<Review | null>>(`${this.baseUrl}/${id}/reviews/me`)
      .pipe(map((res) => res.data));
  }

  saveMyReview(id: string, payload: ReviewPayload): Observable<Review> {
    return this.http
      .put<StandardResponse<Review>>(`${this.baseUrl}/${id}/reviews/me`, payload)
      .pipe(map((res) => res.data));
  }

  /** Index des ingrédients de tous les cookbooks publiés (Kitchen Intelligence). */
  pantryIndex(): Observable<RecipeIngredients[]> {
    return this.http
      .get<StandardResponse<RecipeIngredients[]>>(`${this.baseUrl}/pantry-index`)
      .pipe(map((res) => res.data));
  }

  /** PDF du cookbook (personnalisé au nom du lecteur si le DRM est activé). */
  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/pdf`, { responseType: 'blob' });
  }

  coverUrl(id: string): string {
    return `${this.baseUrl}/${id}/cover`;
  }

  stepImageUrl(id: string, stepId: string): string {
    return `${this.baseUrl}/${id}/steps/${stepId}/image`;
  }
}

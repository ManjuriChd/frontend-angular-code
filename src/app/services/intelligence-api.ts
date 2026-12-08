import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import type { IntelligencePage, IntelligenceQuery, SuggestionItem } from '../models/intelligence';

@Injectable({ providedIn: 'root' })
export class IntelligenceApi {
  private readonly http = inject(HttpClient);
  /** Origin only. A pasted base that already ends in `/api` is accepted. */
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/+$/, '').replace(/\/api$/i, '');

  search(query: IntelligenceQuery): Observable<IntelligencePage> {
    const params = new HttpParams()
      .set('q', query.q)
      .set('sortKey', query.sortKey)
      .set('sortDir', query.sortDir)
      .set('offset', query.offset)
      .set('limit', query.limit);

    return this.http.get<IntelligencePage>(`${this.baseUrl}/api/models`, { params });
  }

  suggest(term: string): Observable<SuggestionItem[]> {
    const params = new HttpParams().set('q', term);
    return this.http.get<SuggestionItem[]>(`${this.baseUrl}/api/models/suggestions`, { params });
  }
}

export function readApiError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'The request could not be completed.';
  }

  if (error.status === 0) {
    return 'The search API is unreachable.';
  }

  const body: unknown = error.error;
  if (body && typeof body === 'object') {
    const problem = body as { title?: unknown; detail?: unknown; errors?: unknown };
    if (typeof problem.detail === 'string' && problem.detail.trim()) {
      return problem.detail;
    }

    if (problem.errors && typeof problem.errors === 'object') {
      const messages = Object.values(problem.errors as Record<string, unknown>)
        .flatMap((value) => (Array.isArray(value) ? value : []))
        .filter((value): value is string => typeof value === 'string');
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (typeof problem.title === 'string' && problem.title.trim()) {
      return problem.title;
    }
  }

  return `Request failed (${error.status}).`;
}

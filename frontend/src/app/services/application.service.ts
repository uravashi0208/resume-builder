// src/app/services/application.service.ts
// Reads are cached (stale-while-revalidate); writes clear what they changed. Token: see AuthInterceptor.
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Application, ApplicationStatus } from '../models/application.model';
import { ResponseCache } from './response-cache.service';

export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  profile: unknown;
  applications: Application[];
}

export interface SearchHit {
  id: string;
  /** text around the hit inside the job description ('' when the words were found elsewhere) */
  snippet: string;
}

const LIST_KEY = 'applications';
const itemKey = (id: string) => `application:${id}`;

@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private apiUrl = `${environment.apiUrl}/applications`;

  constructor(private http: HttpClient, private cache: ResponseCache) {}

  getMyApplications(): Observable<Application[]> {
    return this.cache.swr(LIST_KEY, this.http.get<Application[]>(this.apiUrl));
  }

  getApplicationById(id: string): Observable<Application> {
    return this.cache.swr(itemKey(id), this.http.get<Application>(`${this.apiUrl}/${id}`));
  }

  createApplication(app: Application): Observable<any> {
    return this.http.post(this.apiUrl, app).pipe(tap(() => this.cache.remove(LIST_KEY)));
  }

  updateApplication(id: string, app: Partial<Application>): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}`, app).pipe(tap(() => this.forget(id)));
  }

  deleteApplication(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`).pipe(tap(() => this.forget(id)));
  }

  /** board drag & drop: change ONLY the status (light request) and patch the cached list in place */
  updateStatus(id: string, status: ApplicationStatus): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}`, { status }).pipe(
      tap(() => {
        const list = this.cache.get<Application[]>(LIST_KEY);
        if (list) this.cache.set(LIST_KEY, list.map((a) => (a.id === id ? { ...a, status } : a)));
        this.cache.remove(itemKey(id));
      })
    );
  }

  /** finds applications by words in the job description (and company, title, location, source, notes) */
  searchApplications(q: string): Observable<SearchHit[]> {
    return this.http.get<SearchHit[]>(`${this.apiUrl}/search`, { params: { q } });
  }

  /** everything (profile + every application with CV and job description) for the "Export backup" button */
  exportBackup(): Observable<BackupFile> {
    return this.http.get<BackupFile>(`${this.apiUrl}/export`);
  }

  private forget(id: string) {
    this.cache.remove(LIST_KEY);
    this.cache.remove(itemKey(id));
  }
}

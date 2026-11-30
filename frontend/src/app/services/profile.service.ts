// src/app/services/profile.service.ts
// My profile is cached (stale-while-revalidate). Token: see AuthInterceptor.
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Profile } from '../models/profile.model';
import { ResponseCache } from './response-cache.service';

const MY_PROFILE_KEY = 'profile';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private apiUrl = `${environment.apiUrl}/profiles`;

  constructor(private http: HttpClient, private cache: ResponseCache) {}

  // CREATE / UPSERT — what was just saved is what we show next time, instantly
  saveProfile(profile: Profile): Observable<any> {
    return this.http.post(this.apiUrl, profile).pipe(tap(() => this.cache.set(MY_PROFILE_KEY, profile)));
  }

  // READ - logged in user's own profile
  getMyProfile(): Observable<Profile> {
    return this.cache.swr(MY_PROFILE_KEY, this.http.get<Profile>(`${this.apiUrl}/me`));
  }

  // READ by id
  getProfileById(id: string): Observable<Profile> {
    return this.http.get<Profile>(`${this.apiUrl}/${id}`);
  }

  // READ ALL
  getAllProfiles(): Observable<Profile[]> {
    return this.http.get<Profile[]>(`${this.apiUrl}/all`);
  }

  // UPDATE (partial)
  updateProfile(partial: Partial<Profile>): Observable<any> {
    return this.http.patch(this.apiUrl, partial).pipe(tap(() => this.cache.remove(MY_PROFILE_KEY)));
  }

  // DELETE
  deleteProfile(): Observable<any> {
    return this.http.delete(this.apiUrl).pipe(tap(() => this.cache.remove(MY_PROFILE_KEY)));
  }
}

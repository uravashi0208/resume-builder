// src/app/services/response-cache.service.ts
// "Show what we already know instantly, refresh in the background" (stale-while-revalidate).
//
// Why: the API runs on free hosting that goes to sleep; the first request after a break can take ~40 s.
// With this cache every page opens immediately with the last known data, and the fresh data replaces it
// as soon as the server answers. Data is kept per user (memory + localStorage) and wiped on logout.

import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

const PREFIX = 'rb:';
const MAX_CHARS = 2_000_000;   // never try to persist something huge (localStorage quota is ~5 MB)

@Injectable({ providedIn: 'root' })
export class ResponseCache {
  private mem = new Map<string, unknown>();
  private uid: string | null = null;

  constructor(auth: AuthService) {
    auth.currentUser$.subscribe((user) => {
      const next = user ? user.uid : null;
      if (next === this.uid) return;
      this.mem.clear();
      if (this.uid && !next) this.wipeStorage();   // logged out -> remove this person's saved data from the browser
      this.uid = next;
    });
  }

  get<T>(key: string): T | undefined {
    if (!this.uid) return undefined;
    if (this.mem.has(key)) return this.mem.get(key) as T;
    try {
      const raw = localStorage.getItem(this.storageKey(key));
      if (raw === null) return undefined;
      const value = JSON.parse(raw) as T;
      this.mem.set(key, value);
      return value;
    } catch {
      return undefined;
    }
  }

  set<T>(key: string, value: T): void {
    if (!this.uid) return;
    this.mem.set(key, value);
    try {
      const raw = JSON.stringify(value);
      if (raw.length <= MAX_CHARS) localStorage.setItem(this.storageKey(key), raw);
    } catch { /* storage full / blocked -> memory copy is still used */ }
  }

  remove(key: string): void {
    this.mem.delete(key);
    if (!this.uid) return;
    try { localStorage.removeItem(this.storageKey(key)); } catch { /* ignore */ }
  }

  /**
   * Emits the cached value first (if there is one), then the fresh one from `source$`.
   * If the request fails while a cached value was shown, the error is swallowed (the user keeps seeing the data);
   * with nothing cached the error is passed on as usual.
   */
  swr<T>(key: string, source$: Observable<T>): Observable<T> {
    return new Observable<T>((subscriber) => {
      const cached = this.get<T>(key);
      if (cached !== undefined) subscriber.next(cached);

      const sub = source$.subscribe({
        next: (fresh) => { this.set(key, fresh); subscriber.next(fresh); },
        error: (err) => (cached !== undefined ? subscriber.complete() : subscriber.error(err)),
        complete: () => subscriber.complete(),
      });
      return () => sub.unsubscribe();
    });
  }

  private storageKey(key: string) { return `${PREFIX}${this.uid}:${key}`; }

  private wipeStorage() {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  }
}

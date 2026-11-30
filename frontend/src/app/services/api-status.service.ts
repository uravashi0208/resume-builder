// src/app/services/api-status.service.ts
// Knows whether the API is "slow right now" (a request has been waiting for a while -> the host is probably
// waking up) and can poke the server awake before the user needs it.

import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

/** a request waiting longer than this makes us tell the user the server is waking up */
export const SLOW_AFTER_MS = 3000;

@Injectable({ providedIn: 'root' })
export class ApiStatusService {
  readonly slow$ = new BehaviorSubject<boolean>(false);

  private pending = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  start(): void {
    this.pending++;
    if (!this.timer) {
      this.timer = setTimeout(() => { if (this.pending > 0) this.slow$.next(true); }, SLOW_AFTER_MS);
    }
  }

  end(): void {
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending > 0) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (this.slow$.value) this.slow$.next(false);
  }

  /**
   * Fire-and-forget request to /health when the app opens: a sleeping host starts waking up while the user is
   * still on the login screen instead of when they press "Sign in". (no-cors: we don't need to read the answer)
   */
  warmUp(): void {
    const root = environment.apiUrl.replace(/\/api\/?$/, '');
    try {
      fetch(`${root}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    } catch { /* fetch not available */ }
  }
}

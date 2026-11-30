// "Server is waking up…" — appears when an API call has been waiting for a few seconds.
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ApiStatusService } from '../../services/api-status.service';

@Component({
  selector: 'app-wake-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wake glass" *ngIf="status.slow$ | async" role="status" aria-live="polite">
      <app-spinner [size]="20"></app-spinner>
      <div class="text">
        <strong>Server is waking up…</strong>
        <span>Free hosting sleeps when idle, so the first request can take up to a minute. Your data is safe.</span>
      </div>
    </div>`,
  styles: [`
    .wake { position: fixed; left: 50%; bottom: 1.25rem; z-index: 1000; transform: translateX(-50%);
            display: flex; align-items: center; gap: .85rem; width: max-content; max-width: calc(100vw - 2rem);
            padding: .8rem 1.1rem; border-radius: var(--r-lg); box-shadow: var(--shadow-lg, 0 12px 32px rgba(0,0,0,.12)); animation: fadeUp .3s ease both; }
    .text { display: flex; flex-direction: column; font-size: var(--fs-sm); color: var(--text-secondary); }
    .text strong { color: var(--text-primary); }
  `],
})
export class WakeBannerComponent {
  constructor(public status: ApiStatusService) {}
}

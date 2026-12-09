// <app-status-timeline [history]="application.statusHistory"> — vertical timeline of status changes:
// the status, the date + time, and how many days it took since the step before.
import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { StatusChange, statusKey } from '../../../models/application.model';
import { daysBetween, shortDate } from '../../utils/date';

interface Step { status: string; when: string; gap: number | null; }

@Component({
  selector: 'app-status-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="tl" *ngIf="steps.length">
      <li *ngFor="let s of steps; let last = last" [ngClass]="'st-' + key(s.status)" [class.current]="last">
        <span class="dot"></span>
        <div class="row">
          <app-status-badge [status]="s.status"></app-status-badge>
          <span class="when">{{ s.when }}</span>
          <span class="gap" *ngIf="s.gap !== null">{{ s.gap === 0 ? 'same day' : '+' + s.gap + (s.gap === 1 ? ' day' : ' days') }}</span>
          <span class="now" *ngIf="last && steps.length > 1">current</span>
        </div>
      </li>
    </ol>
    <p class="empty" *ngIf="!steps.length">No status changes recorded yet.</p>`,
  styles: [`
    .tl { list-style: none; margin: 0; padding: 0; }
    li { position: relative; padding: 0 0 1.35rem 1.6rem; }
    li:last-child { padding-bottom: 0; }
    li::before { content: ''; position: absolute; left: 5px; top: 14px; bottom: -2px; width: 2px; background: var(--border); }
    li:last-child::before { display: none; }
    .dot { position: absolute; left: 0; top: 7px; width: 12px; height: 12px; border-radius: 50%; background: var(--st); box-shadow: 0 0 0 4px var(--st-bg); }
    li.current .dot { box-shadow: 0 0 0 4px var(--st-bg), 0 0 14px 1px var(--st); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .8rem; }
    .when { font-size: var(--fs-sm); color: var(--text-secondary); }
    .gap { font-size: var(--fs-xs); color: var(--text-muted); }
    .now { font-size: var(--fs-2xs); font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--st); }
    .empty { font-size: var(--fs-sm); color: var(--text-muted); }
  `],
})
export class StatusTimelineComponent implements OnChanges {
  @Input() history: StatusChange[] | null | undefined = [];
  steps: Step[] = [];
  readonly key = statusKey;

  ngOnChanges(): void {
    const sorted = [...(this.history ?? [])].filter((h) => h?.at).sort((a, b) => a.at.localeCompare(b.at));
    this.steps = sorted.map((h, i) => ({
      status: h.status,
      when: this.format(h.at),
      gap: i === 0 ? null : daysBetween(this.day(sorted[i - 1].at), this.day(h.at)),
    }));
  }

  /** the calendar day (local) of an ISO date-time, as yyyy-mm-dd */
  private day(iso: string): string {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private format(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${shortDate(this.day(iso))}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  }
}

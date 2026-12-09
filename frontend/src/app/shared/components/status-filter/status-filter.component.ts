// <app-status-filter [counts]="counts" [(value)]="statusFilter">
// Summary strip for the applications page: total + proportion bar + one pill per status (with its count).
// The pills ARE the status filter: click one to show only that status, click it again (or "All") to clear.
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { ApplicationStatus, statusKey } from '../../../models/application.model';

export type StatusFilterValue = 'All' | ApplicationStatus;

@Component({
  selector: 'app-status-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="strip glass">
      <div class="top">
        <div class="total"><span class="n">{{ total }}</span><span class="total-label">{{ total === 1 ? 'application' : 'applications' }}</span></div>
        <app-status-bar class="bar" [items]="counts"></app-status-bar>
      </div>

      <div class="pills" role="group" aria-label="Filter by status">
        <button type="button" class="pill all" [class.active]="value === 'All'" [attr.aria-pressed]="value === 'All'"
                (click)="valueChange.emit('All')">All <b>{{ total }}</b></button>

        <button type="button" class="pill" *ngFor="let c of counts" [ngClass]="'st-' + key(c.status)"
                [class.active]="value === c.status" [class.zero]="!c.count" [attr.aria-pressed]="value === c.status"
                (click)="pick(c.status)"><i></i>{{ c.status }} <b>{{ c.count }}</b></button>
      </div>
    </div>`,
  styles: [`
    :host { display: block; }
    .strip { padding: 1.15rem 1.35rem 1.2rem; border-radius: var(--r-xl); box-shadow: var(--shadow-sm); }

    .top { display: flex; align-items: center; gap: 1.5rem; }
    .total { display: flex; align-items: baseline; gap: .5rem; flex: none; }
    .n { font-family: var(--font-display); font-size: 2.6rem; font-weight: 600; line-height: 1; letter-spacing: -.02em; color: var(--text-primary); }
    .total-label { font-size: var(--fs-xs); font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-muted); }
    .bar { flex: 1; min-width: 0; }

    .pills { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
    .pill {
      display: inline-flex; align-items: center; gap: .45rem; padding: .42rem .85rem; white-space: nowrap;
      font-size: var(--fs-sm); font-weight: 600; color: var(--text-secondary);
      background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--r-pill);
      transition: border-color var(--t-fast), background var(--t-fast), color var(--t-fast), box-shadow var(--t-fast), opacity var(--t-fast);
    }
    .pill i { width: 8px; height: 8px; border-radius: 50%; background: var(--st); box-shadow: 0 0 8px -1px var(--st); }
    .pill b { font-weight: 700; color: var(--text-primary); }
    .pill:hover { border-color: var(--st, var(--border-brand-hover)); }
    .pill.zero { opacity: .55; }
    .pill.zero:hover { opacity: 1; }

    .pill.active { background: var(--st-bg); border-color: var(--st); color: var(--st); opacity: 1; box-shadow: 0 4px 14px -6px var(--st); }
    .pill.active b { color: inherit; }
    .pill.all.active { background: var(--grad-brand); border-color: transparent; color: var(--on-brand); box-shadow: var(--shadow-brand); }

    @media (max-width: 560px) { .top { flex-direction: column; align-items: stretch; gap: .8rem; } }
  `],
})
export class StatusFilterComponent {
  @Input() counts: { status: ApplicationStatus; count: number }[] = [];
  @Input() value: StatusFilterValue = 'All';
  @Output() valueChange = new EventEmitter<StatusFilterValue>();

  readonly key = statusKey;

  get total(): number {
    return this.counts.reduce((sum, c) => sum + c.count, 0);
  }

  pick(status: ApplicationStatus) {
    this.valueChange.emit(this.value === status ? 'All' : status);
  }
}

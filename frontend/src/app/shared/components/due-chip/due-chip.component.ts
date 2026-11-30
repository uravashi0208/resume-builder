// <app-due-chip kind="Follow-up" date="2026-12-02" [overdue]="true"> — "Follow-up · 2 Dec 2026" / "Interview · today"
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { shortDate, todayIso } from '../../utils/date';

@Component({
  selector: 'app-due-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="due" [class.interview]="kind === 'Interview'" [class.overdue]="overdue">{{ kind }} · {{ label }}<ng-container *ngIf="overdue"> (overdue)</ng-container></span>`,
  styles: [`
    .due { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; white-space: nowrap; background: var(--brand-soft-2); color: var(--brand-dark); }
    .due.interview { background: var(--warning-bg); color: var(--warning); }
    .due.overdue { background: var(--pink-soft); color: var(--pink); }
  `],
})
export class DueChipComponent {
  @Input() kind: 'Interview' | 'Follow-up' = 'Follow-up';
  @Input() date = '';
  @Input() overdue = false;
  get label() { return this.date === todayIso() ? 'today' : shortDate(this.date); }
}

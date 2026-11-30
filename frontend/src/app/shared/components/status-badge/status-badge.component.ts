// <app-status-badge [status]="app.status"> — coloured status pill (colours: global `.st-*` classes).
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { statusKey } from '../../../models/application.model';

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [ngClass]="'st-' + key">{{ status }}</span>`,
  styles: [`
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: var(--r-pill); font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; background: var(--st-bg, var(--bg-subtle)); color: var(--st, var(--text-secondary)); }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  `],
})
export class StatusBadgeComponent {
  @Input() status: string | null | undefined = '';
  get key() { return statusKey(this.status); }
}

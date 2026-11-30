// <app-status-bar [items]="[{status:'Applied', count:4}, {status:'Rejected', count:1}]">
// One thin bar split into coloured parts, one per status, sized by count (colours: global `.st-*` classes).
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { statusKey } from '../../../models/application.model';

export interface StatusCount { status: string; count: number; }

@Component({
  selector: 'app-status-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" role="img" [attr.aria-label]="label">
      <span *ngFor="let s of visible" [ngClass]="'st-' + key(s.status)" [style.flex-grow]="s.count" [attr.title]="s.status + ': ' + s.count"></span>
    </div>`,
  styles: [`
    :host { display: block; }
    .stack { display: flex; gap: 3px; height: 12px; border-radius: var(--r-pill); overflow: hidden; background: var(--bg-subtle); }
    .stack span { flex-basis: 0; min-width: 8px; background: var(--st); }
  `],
})
export class StatusBarComponent {
  @Input() items: StatusCount[] = [];
  readonly key = statusKey;
  get visible() { return this.items.filter((i) => i.count > 0); }
  get label() { return this.visible.map((i) => `${i.status} ${i.count}`).join(', ') || 'No applications'; }
}

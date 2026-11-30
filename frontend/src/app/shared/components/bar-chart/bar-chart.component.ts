// <app-bar-chart [labels]="['Jun','Jul']" [series]="[{name:'Applied', values:[3,5], tone:'brand'}, {name:'Interviews', values:[1,2], tone:'warn'}]">
// Small grouped bar chart drawn with plain CSS (no chart library). tone: brand | warn | ok | pink
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export interface BarSeries { name: string; values: number[]; tone?: 'brand' | 'warn' | 'ok' | 'pink'; }

@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="legend" *ngIf="series.length > 1">
      <span *ngFor="let s of series" class="lg"><i [ngClass]="'tone-' + (s.tone || 'brand')"></i>{{ s.name }}</span>
    </div>
    <div class="plot" role="img" [attr.aria-label]="'Bar chart: ' + labels.join(', ')">
      <div class="col" *ngFor="let l of labels; let i = index" [attr.title]="titles[i] || l">
        <div class="bars">
          <div class="bar" *ngFor="let s of series" [ngClass]="'tone-' + (s.tone || 'brand')"
               [style.height.%]="pct(s.values[i])" [attr.title]="s.name + ': ' + (s.values[i] || 0)">
            <span class="n" *ngIf="s.values[i]">{{ s.values[i] }}</span>
          </div>
        </div>
        <span class="lbl">{{ l }}</span>
      </div>
    </div>`,
  styles: [`
    :host { display: block; }
    .legend { display: flex; flex-wrap: wrap; gap: .4rem 1rem; margin-bottom: .6rem; font-size: var(--fs-xs); color: var(--text-secondary); }
    .lg { display: inline-flex; align-items: center; gap: .4rem; }
    .lg i { width: 10px; height: 10px; border-radius: 3px; }
    .plot { display: flex; align-items: flex-end; gap: .6rem; height: 170px; }
    .col { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: stretch; height: 100%; }
    .bars { flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 4px; border-bottom: 1px solid var(--border); }
    .bar { position: relative; flex: 1; max-width: 28px; min-height: 2px; border-radius: 6px 6px 0 0; transition: height var(--t-med); }
    .n { position: absolute; top: -1.15rem; left: 0; right: 0; text-align: center; font-size: var(--fs-2xs); font-weight: 700; color: var(--text-secondary); }
    .lbl { margin-top: .35rem; text-align: center; font-size: var(--fs-xs); color: var(--text-muted); }
    .tone-brand { background: var(--grad-brand); } .tone-warn { background: var(--apricot); }
    .tone-ok { background: var(--success); } .tone-pink { background: var(--pink); }
  `],
})
export class BarChartComponent {
  @Input() labels: string[] = [];
  /** optional longer text per label (tooltip) */
  @Input() titles: string[] = [];
  @Input() series: BarSeries[] = [];

  private get max(): number { return Math.max(1, ...this.series.flatMap((s) => s.values)); }
  /** height in %, leaving head-room for the number above the tallest bar */
  pct(v: number | undefined): number { return v ? Math.max(4, (v / this.max) * 86) : 0; }
}

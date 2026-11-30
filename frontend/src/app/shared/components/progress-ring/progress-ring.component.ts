// <app-progress-ring [value]="63" [size]="110"> centre content </app-progress-ring>
// A circular progress (0-100) that fills up when it appears. Colours: --ring-from / --ring-to / --ring-track.
import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy } from '@angular/core';

let nextId = 0;

@Component({
  selector: 'app-progress-ring',
  template: `
    <div class="ring" [style.width.px]="size" [style.height.px]="size">
      <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" aria-hidden="true">
        <defs>
          <linearGradient [attr.id]="gid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="from"/><stop offset="1" class="to"/></linearGradient>
        </defs>
        <circle class="track" [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="r" [attr.stroke-width]="stroke"/>
        <circle class="bar" [attr.cx]="size / 2" [attr.cy]="size / 2" [attr.r]="r" [attr.stroke-width]="stroke"
                [attr.stroke]="'url(#' + gid + ')'" [attr.stroke-dasharray]="circ" [attr.stroke-dashoffset]="offset"
                [attr.transform]="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'"/>
      </svg>
      <div class="centre"><ng-content></ng-content></div>
    </div>`,
  styles: [`
    :host { display: inline-block; }
    .ring { position: relative; }
    svg { display: block; width: 100%; height: 100%; }
    circle { fill: none; }
    .track { stroke: var(--ring-track, var(--border)); }
    .bar { stroke-linecap: round; transition: stroke-dashoffset 1.1s cubic-bezier(.2, .8, .2, 1); filter: drop-shadow(0 0 6px var(--ring-glow, transparent)); }
    .from { stop-color: var(--ring-from, var(--brand)); }
    .to   { stop-color: var(--ring-to, var(--pink)); }
    .centre { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  `],
})
export class ProgressRingComponent implements OnChanges, OnDestroy {
  @Input() value = 0;
  @Input() size = 110;
  @Input() stroke = 9;

  readonly gid = `ring-grad-${++nextId}`;
  private shown = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private cdr: ChangeDetectorRef) {}

  get r() { return (this.size - this.stroke) / 2; }
  get circ() { return 2 * Math.PI * this.r; }
  get offset() { return this.circ * (1 - Math.min(100, Math.max(0, this.shown)) / 100); }

  ngOnChanges(): void {
    // first paint empty, then fill -> the CSS transition draws the animation
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.shown = this.value; this.cdr.markForCheck(); }, 80);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}

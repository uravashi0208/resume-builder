// <app-count-up [value]="stats.total" suffix="%"> — a number that counts up from 0 when it appears.
// With "reduce motion" turned on (or no animation support) it just shows the final number.
import { Component, Input, OnChanges, OnDestroy } from '@angular/core';

@Component({
  selector: 'app-count-up',
  template: `{{ display }}{{ suffix }}`,
})
export class CountUpComponent implements OnChanges, OnDestroy {
  @Input() value = 0;
  @Input() suffix = '';
  @Input() duration = 900;

  display = 0;
  private raf = 0;

  ngOnChanges(): void {
    cancelAnimationFrame?.(this.raf);
    const to = Math.round(+this.value || 0);
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame !== 'function' || to === this.display) {
      this.display = to;
      return;
    }
    const from = this.display;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / this.duration);
      this.display = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));   // ease-out
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame?.(this.raf);
  }
}

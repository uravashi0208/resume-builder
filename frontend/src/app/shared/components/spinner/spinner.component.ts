// <app-spinner [size]="22"> — the one loading spinner of the app.
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="spinner" [style.width.px]="size" [style.height.px]="size" role="progressbar" aria-label="Loading"></span>`,
  styles: [`
    :host { display: inline-flex; flex: none; }
    .spinner { border-radius: 50%; border: 2.5px solid var(--border-brand); border-top-color: var(--brand); animation: spin .7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class SpinnerComponent {
  @Input() size = 22;
}

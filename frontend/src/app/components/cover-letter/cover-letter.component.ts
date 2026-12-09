// <app-cover-letter [letter]="letter"> — the cover letter as it will look on paper (same structure as the PDF).
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CoverLetterData } from '../../models/cover-letter';

@Component({
  selector: 'app-cover-letter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cover-letter.component.html',
  styleUrls: ['./cover-letter.component.css'],
})
export class CoverLetterComponent {
  @Input() letter: CoverLetterData | null = null;
}

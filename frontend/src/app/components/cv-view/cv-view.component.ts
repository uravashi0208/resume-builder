// src/app/components/cv-view/cv-view.component.ts
// Read-only page for one application: header, then CV / Job description / Cover letter / History (tabs),
// or job description + CV side by side. No download / print.

import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationService } from '../../services/application.service';
import { ProfileService } from '../../services/profile.service';
import { Application, StatusChange } from '../../models/application.model';
import { Profile } from '../../models/profile.model';
import { TabOption } from '../../shared/components/segmented-tabs/segmented-tabs.component';
import { normalizeUrl, stripTags } from '../../shared/utils/text';
import { shortDate } from '../../shared/utils/date';
import { CoverLetterData, buildCoverLetterData, hasPlaceholders } from '../../models/cover-letter';
import { CoverLetterPdfService } from '../../services/cover-letter-pdf.service';

type View = 'cv' | 'jd' | 'cover' | 'history' | 'both';

@Component({
  selector: 'app-cv-view',
  templateUrl: './cv-view.component.html',
  styleUrls: ['./cv-view.component.css'],
})
export class CvViewComponent implements OnInit {
  profile: Profile | null = null;
  application: Application | null = null;
  hasJobDescription = false;
  hasCoverLetter = false;
  history: StatusChange[] = [];
  /** the cover letter laid out as a formal letter (same as the PDF) */
  letter: CoverLetterData | null = null;
  downloading = false;
  downloadError = '';
  /** only the tabs that have something to show */
  tabs: TabOption[] = [{ value: 'cv', label: 'CV' }];
  loading = true;
  view: View = 'cv';
  readonly shortDate = shortDate;

  constructor(
    private profileService: ProfileService,
    private applicationService: ApplicationService,
    private route: ActivatedRoute,
    private router: Router,
    private letters: CoverLetterPdfService
  ) {}

  ngOnInit(): void {
    const appId = this.route.snapshot.paramMap.get('id');
    if (!appId) return this.loadSharedProfile();

    this.applicationService.getApplicationById(appId).subscribe({
      next: (app) => {
        this.application = app;
        this.hasJobDescription = !!stripTags(app.jobDescription);
        this.hasCoverLetter = !!stripTags(app.coverLetter);
        this.history = app.statusHistory ?? [];
        this.tabs = this.buildTabs();
        app.profile ? this.show(app.profile) : this.loadSharedProfile();
      },
      error: () => this.loadSharedProfile(),
    });
  }

  private buildTabs(): TabOption[] {
    const tabs: TabOption[] = [{ value: 'cv', label: 'CV' }];
    if (this.hasJobDescription) tabs.push({ value: 'jd', label: 'Job Description' });
    if (this.hasCoverLetter) tabs.push({ value: 'cover', label: 'Cover Letter' });
    if (this.history.length) tabs.push({ value: 'history', label: 'History' });
    if (this.hasJobDescription) tabs.push({ value: 'both', label: 'Side by side', wideOnly: true });
    return tabs;
  }

  private loadSharedProfile() {
    this.profileService.getMyProfile().subscribe({
      next: (p) => this.show(p),
      error: () => (this.loading = false),
    });
  }

  private show(p: Profile) {
    this.profile = p;
    this.letter = this.application ? buildCoverLetterData(this.application, p) : null;
    this.loading = false;
  }

  get jobLink(): string { return normalizeUrl(this.application?.jobUrl); }
  /** phone number reduced to what a tel: link needs */
  get telHref(): string { return (this.application?.recruiterPhone ?? '').replace(/[^\d+]/g, ''); }
  get hasRecruiter(): boolean {
    const a = this.application;
    return !!(a?.recruiterName || a?.recruiterEmail || a?.recruiterPhone);
  }

  setView(v: string) {
    this.view = v as View;
  }

  /** formal PDF of the cover letter: "<name>_<Applied_Title>.pdf" */
  async downloadCoverLetter() {
    if (!this.application || !this.profile) return;
    if (hasPlaceholders(this.application.coverLetter)
        && !confirm('The letter still has [bracketed] prompts that are not filled in. Download anyway?')) return;
    this.downloading = true;
    this.downloadError = '';
    try {
      await this.letters.downloadFor(this.application, this.profile);
    } catch {
      this.downloadError = 'Could not create the PDF. Please try again.';
    } finally {
      this.downloading = false;
    }
  }

  /** a new application pre-filled with this one */
  clone() {
    this.router.navigate(['/applications/new'], { queryParams: { from: this.application?.id } });
  }

  back() {
    this.router.navigate([this.application ? '/applications' : '/dashboard']);
  }
}

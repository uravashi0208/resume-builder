// src/app/components/application-editor/application-editor.component.ts
// "New / Edit application": company details + the shared CV form, one section at a time,
// with a live plain view of the CV on the right.

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationService } from '../../services/application.service';
import { ProfileService } from '../../services/profile.service';
import { CvFormService } from '../../services/cv-form.service';
import { APPLICATION_SOURCES, APPLICATION_STATUSES, LETTER_CLOSINGS, WORK_TYPES } from '../../models/application.model';
import { CoverLetterData, buildCoverLetterData, hasPlaceholders, starterCoverLetterHtml } from '../../models/cover-letter';
import { CoverLetterPdfService } from '../../services/cover-letter-pdf.service';
import { stripTags } from '../../shared/utils/text';
import { todayIso } from '../../shared/utils/date';
import { CV_SECTIONS } from '../../models/cv-sections';
import { Profile } from '../../models/profile.model';
import { NavItem } from '../../shared/components/side-nav/side-nav.component';

@Component({
  selector: 'app-application-editor',
  templateUrl: './application-editor.component.html',
  styleUrls: ['./application-editor.component.css'],
})
export class ApplicationEditorComponent implements OnInit {
  readonly sections: NavItem[] = [
    { key: 'company', label: 'Company Details' },
    { key: 'tracking', label: 'Tracking & Contact' },
    { key: 'cover', label: 'Cover Letter' },
    ...CV_SECTIONS,
  ];
  readonly statusOptions = APPLICATION_STATUSES.map((s) => ({ value: s, label: s }));
  readonly workTypeOptions = WORK_TYPES.map((s) => ({ value: s, label: s }));
  readonly sourceOptions = APPLICATION_SOURCES.map((s) => ({ value: s, label: s }));
  readonly closingOptions = LETTER_CLOSINGS.map((s) => ({ value: s, label: s }));

  activeSection = 'company';
  form!: FormGroup;
  editingId: string | null = null;
  /** "Clone": id of the application this new one is copied from, and its company (for the subtitle) */
  cloneFromId: string | null = null;
  cloneSource = '';
  saving = false;
  downloading = false;
  loading = true;
  errorMsg = '';

  constructor(
    private fb: FormBuilder,
    private cv: CvFormService,
    private letters: CoverLetterPdfService,
    private applicationService: ApplicationService,
    private profileService: ProfileService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.editingId = this.route.snapshot.paramMap.get('id');
    this.cloneFromId = this.editingId ? null : (this.route.snapshot.queryParamMap?.get('from') ?? null);
    this.form = this.fb.group({
      company: this.fb.group({
        companyName: ['', Validators.required],
        appliedTitle: ['', Validators.required],
        applyDate: ['', Validators.required],
        location: [''],
        status: ['Applied', Validators.required],
        jobDescription: [''],
        jobUrl: [''],
        interviewDate: [''],
        followUpDate: [''],
        recruiterName: [''],
        recruiterEmail: ['', Validators.email],
        recruiterPhone: [''],
        workType: [''],
        source: [''],
        expectedSalary: [''],
        offeredSalary: [''],
        coverLetter: [''],
        letterRecipient: [''],
        letterClosing: ['Kind regards'],
      }),
      profile: this.cv.build(),
    });
    this.loadData();
  }

  // ── steps (the sidebar is also a wizard: Previous / Next) ──
  get stepIndex(): number { return this.sections.findIndex((s) => s.key === this.activeSection); }
  get stepLabel(): string { return this.sections[this.stepIndex]?.label ?? ''; }
  get progress(): number { return ((this.stepIndex + 1) / this.sections.length) * 100; }
  get isLast(): boolean { return this.stepIndex === this.sections.length - 1; }

  go(key: string) {
    this.activeSection = key;
    document.querySelector('.editor-main')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }
  prev() { this.go(this.sections[Math.max(0, this.stepIndex - 1)].key); }
  next() { this.go(this.sections[Math.min(this.sections.length - 1, this.stepIndex + 1)].key); }

  /** line under the page title: live company + role once typed */
  get subtitle(): string {
    if (this.cloneSource) return `Copied from ${this.cloneSource} — change what is different.`;
    const { companyName, appliedTitle } = this.form.get('company')?.value ?? {};
    return [companyName, appliedTitle].filter(Boolean).join(' — ') || 'Company details, job description and the CV you send for it.';
  }

  /** the letter as it will look on paper — rebuilt only when the form changed (form.value is cached until then) */
  private letterFor: unknown;
  private letterCache: CoverLetterData | null = null;
  get letterPreview(): CoverLetterData {
    const v = this.form.value;
    if (v !== this.letterFor) {
      this.letterFor = v;
      this.letterCache = buildCoverLetterData(v.company, v.profile);
    }
    return this.letterCache!;
  }

  /** fills the letter with a professional 4-paragraph starter (opening · experience · why this company · closing) */
  insertTemplate() {
    const ctrl = this.form.get('company.coverLetter')!;
    if (stripTags(ctrl.value) && !confirm('Replace the current letter text with the template?')) return;
    ctrl.setValue(starterCoverLetterHtml(this.form.get('company')!.value, this.profileForm.value));
    ctrl.markAsDirty();
  }

  /** formal PDF: "<name>_<Applied_Title>.pdf" */
  async downloadLetter() {
    const company = this.form.get('company')!.value;
    this.errorMsg = '';
    if (!stripTags(company.coverLetter)) { this.errorMsg = 'Write the cover letter first.'; return; }
    if (hasPlaceholders(company.coverLetter)
        && !confirm('The letter still has [bracketed] prompts that are not filled in. Download anyway?')) return;
    this.downloading = true;
    try {
      await this.letters.downloadFor(company, this.profileForm.value);
    } catch {
      this.errorMsg = 'Could not create the PDF. Please try again.';
    } finally {
      this.downloading = false;
    }
  }

  get profileForm(): FormGroup {
    return this.form.get('profile') as FormGroup;
  }

  /** live plain view of whatever is typed in the form */
  get previewProfile(): Profile {
    return this.profileForm.value as Profile;
  }

  private loadData() {
    if (!this.editingId) {
      // new application: copy an existing one (Clone) or prefill the CV content from the user's saved profile
      this.cloneFromId ? this.loadClone(this.cloneFromId) : this.loadBaseProfile();
      return;
    }
    this.applicationService.getApplicationById(this.editingId).subscribe({
      next: (app) => {
        // cached copy first, fresh copy later: never overwrite what the user has already typed
        if (this.form.dirty) return;
        const { profile, ...company } = app;
        this.form.get('company')?.patchValue(company);
        if (profile) {
          // each application keeps its OWN cv content
          this.cv.patch(this.profileForm, profile);
          this.loading = false;
        } else {
          // old application saved before snapshots existed -> fall back to the shared profile
          this.loadBaseProfile();
        }
      },
      error: () => {
        this.errorMsg = 'Application not found.';
        this.loading = false;
      },
    });
  }

  /**
   * Clone: everything of the old application (details, job description, cover letter, recruiter, CV…) is copied;
   * only what belongs to the old one is reset — status, dates and the offered salary.
   */
  private loadClone(sourceId: string) {
    this.applicationService.getApplicationById(sourceId).subscribe({
      next: (app) => {
        if (this.form.dirty) return;
        this.cloneSource = app.companyName;
        const { profile, ...company } = app;
        this.form.get('company')?.patchValue({
          ...company, status: 'Applied', applyDate: todayIso(), interviewDate: '', followUpDate: '', offeredSalary: '',
        });
        profile ? this.cv.patch(this.profileForm, profile) : this.loadBaseProfile();
        this.loading = false;
      },
      error: () => this.loadBaseProfile(),      // the original can not be read -> start from the profile instead
    });
  }

  private loadBaseProfile() {
    this.profileService.getMyProfile().subscribe({
      next: (profile) => {
        if (!this.form.dirty) this.cv.patch(this.profileForm, profile);   // same rule: keep what the user typed
        this.loading = false;
      },
      error: () => { this.loading = false; },   // new user: the empty form stays
    });
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMsg = 'Please fill all required fields (Company Details & Basic Info).';
      return;
    }

    this.saving = true;
    this.errorMsg = '';

    const profileData = this.profileForm.value;
    // the CV content is stored INSIDE the application, so applications don't overwrite each other
    const payload = { ...this.form.get('company')?.value, profile: profileData };

    // both calls are independent -> run them together (one wait instead of two)
    const saveApplication$ = this.editingId
      ? this.applicationService.updateApplication(this.editingId, payload)
      : this.applicationService.createApplication(payload);

    forkJoin([this.profileService.saveProfile(profileData), saveApplication$]).subscribe({
      next: () => { this.saving = false; this.router.navigate(['/applications']); },
      error: (err) => { this.saving = false; this.errorMsg = err?.error?.message || 'Failed to save application.'; },
    });
  }

  cancel() {
    this.router.navigate(['/applications']);
  }
}

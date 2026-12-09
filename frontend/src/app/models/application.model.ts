// src/app/models/application.model.ts
import { Profile } from './profile.model';

/** single source of truth for the status values (table filter, editor dropdown, board columns, stats, badge) */
export const APPLICATION_STATUSES = [
  'Applied', 'Interview', 'Offer', 'Accepted', 'Rejected', 'Withdrawn', 'No response',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** still "in play": these get follow-up reminders */
export const ACTIVE_STATUSES: readonly ApplicationStatus[] = ['Applied', 'Interview', 'Offer'];

/** statuses that mean "an interview happened / is happening" (used for the interview count) */
export const INTERVIEW_STAGE_STATUSES: readonly ApplicationStatus[] = ['Interview', 'Offer', 'Accepted'];

/** keep in sync with WORK_TYPES / SOURCES in backend/controllers/applicationController.js */
export const WORK_TYPES = ['Remote', 'Hybrid', 'On-site'] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const APPLICATION_SOURCES = ['LinkedIn', 'Referral', 'Company site', 'Job board', 'Recruiter', 'Other'] as const;
export type ApplicationSource = (typeof APPLICATION_SOURCES)[number];

/** how the cover letter ends (keep in sync with CLOSINGS in the backend) */
export const LETTER_CLOSINGS = ['Kind regards', 'Best regards', 'Sincerely', 'Yours sincerely', 'Yours faithfully', 'Respectfully'] as const;
export type LetterClosing = (typeof LETTER_CLOSINGS)[number];

/** any kind of reply from the company (an interview, an offer, a rejection …) — used for "where do responses come from" */
export const RESPONDED_STATUSES: readonly ApplicationStatus[] = ['Interview', 'Offer', 'Accepted', 'Rejected'];

/** one step of the status timeline (written by the server whenever the status changes) */
export interface StatusChange {
  status: ApplicationStatus;
  at: string;   // ISO date-time
}

/** css-friendly key: "No response" -> "no-response" (global classes `.st-<key>` colour a status everywhere) */
export const statusKey = (status?: string | null): string => (status ?? '').toLowerCase().replace(/\s+/g, '-');

export interface Application {
  id?: string;
  companyName: string;
  appliedTitle: string;
  applyDate: string; // yyyy-mm-dd
  location: string;
  status: ApplicationStatus;
  notes?: string;
  /** the job posting text, kept so you can read it later (HTML from the rich editor) */
  jobDescription?: string;
  /** link to the original job posting */
  jobUrl?: string;
  interviewDate?: string;  // yyyy-mm-dd
  followUpDate?: string;   // yyyy-mm-dd
  recruiterName?: string;
  recruiterEmail?: string;
  recruiterPhone?: string;
  workType?: WorkType | '';
  source?: ApplicationSource | '';
  /** free text on purpose: "€5,000 / month", "120k PLN", "negotiable" */
  expectedSalary?: string;
  offeredSalary?: string;
  /** cover letter for THIS application (HTML from the rich editor) */
  coverLetter?: string;
  /** who the letter is addressed to ('' = "Dear Hiring Manager,") */
  letterRecipient?: string;
  letterClosing?: LetterClosing | '';
  /** read-only: when the status changed (set by the server) */
  statusHistory?: StatusChange[];
  /** Snapshot of the CV content used for THIS application only */
  profile?: Profile;
}

export function emptyApplication(): Application {
  return {
    companyName: '',
    appliedTitle: '',
    applyDate: '',
    location: '',
    status: 'Applied',
    notes: '',
    jobDescription: '',
    jobUrl: '',
    interviewDate: '',
    followUpDate: '',
    recruiterName: '',
    recruiterEmail: '',
    recruiterPhone: '',
    workType: '',
    source: '',
    expectedSalary: '',
    offeredSalary: '',
    coverLetter: '',
    letterRecipient: '',
    letterClosing: 'Kind regards',
  };
}

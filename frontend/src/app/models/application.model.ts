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
  };
}

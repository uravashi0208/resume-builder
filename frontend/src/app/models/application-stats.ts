// src/app/models/application-stats.ts
// Pure functions behind the dashboard numbers (no Angular, easy to test).

import {
  ACTIVE_STATUSES, APPLICATION_STATUSES, Application, ApplicationStatus, INTERVIEW_STAGE_STATUSES, RESPONDED_STATUSES,
} from './application.model';
import { MONTHS, addDays, daysBetween, monthKey, todayIso } from '../shared/utils/date';

export interface MonthStat {
  key: string;        // "2026-11"
  label: string;      // "Nov"
  title: string;      // "Nov 2026"
  applied: number;    // applications sent that month
  interviews: number; // of those: how many reached an interview
}

export interface FunnelStep {
  label: string;
  status: ApplicationStatus;   // colour of the step
  count: number;
  pct: number;                 // % of all applications (0-100)
}

export interface SourceStat {
  source: string;
  applications: number;
  responses: number;      // got any reply: interview, offer, accepted or rejected
  interviews: number;
  responseRate: number;   // 0-100
}

export interface UpcomingItem {
  id: string;
  kind: 'Interview' | 'Follow-up';
  date: string;
  company: string;
  title: string;
  overdue: boolean;
  today: boolean;
}

export interface DashboardStats {
  total: number;
  active: number;
  thisMonth: MonthStat;
  offers: number;               // Offer + Accepted
  interviewTotal: number;
  interviewRate: number;        // 0-100, % of all applications that reached an interview
  byStatus: { status: ApplicationStatus; count: number }[];  // only statuses that have at least one
  monthly: MonthStat[];         // last N months, oldest first
  funnel: FunnelStep[];         // Applied -> Interview -> Offer -> Accepted
  bySource: SourceStat[];       // best response rate first; only applications that have a source
  upcoming: UpcomingItem[];
}

/** an application "reached an interview" if its status says so or an interview date was entered */
export const reachedInterview = (a: Application): boolean =>
  INTERVIEW_STAGE_STATUSES.includes(a.status) || !!a.interviewDate;

/** the company replied in some way (status says so, or an interview date was entered) */
export const gotResponse = (a: Application): boolean => RESPONDED_STATUSES.includes(a.status) || !!a.interviewDate;

const isActive = (a: Application) => ACTIVE_STATUSES.includes(a.status);

export function buildDashboardStats(apps: Application[], now: Date = new Date(), months = 6): DashboardStats {
  const today = todayIso(now);

  // last N months (oldest first), counted by the month the application was sent
  const monthly: MonthStat[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthly.push({ key, label: MONTHS[d.getMonth()], title: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, applied: 0, interviews: 0 });
  }
  for (const a of apps) {
    const m = monthly.find((x) => x.key === monthKey(a.applyDate));
    if (!m) continue;
    m.applied++;
    if (reachedInterview(a)) m.interviews++;
  }

  const interviewTotal = apps.filter(reachedInterview).length;

  // what needs attention: interviews in the next 30 days, follow-ups due within 14 days (or already overdue)
  const upcoming: UpcomingItem[] = [];
  for (const a of apps) {
    if (!a.id || !isActive(a)) continue;
    const base = { id: a.id, company: a.companyName, title: a.appliedTitle };
    if (a.interviewDate && a.interviewDate >= today && a.interviewDate <= addDays(today, 30)) {
      upcoming.push({ ...base, kind: 'Interview', date: a.interviewDate, overdue: false, today: a.interviewDate === today });
    }
    if (a.followUpDate && a.followUpDate <= addDays(today, 14)) {
      upcoming.push({ ...base, kind: 'Follow-up', date: a.followUpDate, overdue: a.followUpDate < today, today: a.followUpDate === today });
    }
  }
  upcoming.sort((x, y) => x.date.localeCompare(y.date));

  const offers = apps.filter((a) => a.status === 'Offer' || a.status === 'Accepted').length;
  const accepted = apps.filter((a) => a.status === 'Accepted').length;
  const step = (label: string, status: ApplicationStatus, count: number): FunnelStep =>
    ({ label, status, count, pct: apps.length ? Math.round((count / apps.length) * 100) : 0 });

  const sources = new Map<string, Application[]>();
  for (const a of apps) if (a.source) sources.set(a.source, [...(sources.get(a.source) ?? []), a]);
  const bySource: SourceStat[] = [...sources].map(([source, list]) => {
    const responses = list.filter(gotResponse).length;
    return { source, applications: list.length, responses, interviews: list.filter(reachedInterview).length, responseRate: Math.round((responses / list.length) * 100) };
  }).sort((x, y) => y.responseRate - x.responseRate || y.applications - x.applications);

  return {
    total: apps.length,
    active: apps.filter(isActive).length,
    thisMonth: monthly[monthly.length - 1],
    offers,
    interviewTotal,
    interviewRate: apps.length ? Math.round((interviewTotal / apps.length) * 100) : 0,
    byStatus: APPLICATION_STATUSES
      .map((status) => ({ status, count: apps.filter((a) => a.status === status).length }))
      .filter((s) => s.count > 0),
    monthly,
    funnel: [step('Applied', 'Applied', apps.length), step('Interview', 'Interview', interviewTotal), step('Offer', 'Offer', offers), step('Accepted', 'Accepted', accepted)],
    bySource,
    upcoming,
  };
}

/** for the table / board: the next date that matters for one application */
export function nextDate(a: Application, now: Date = new Date()): { kind: 'Interview' | 'Follow-up'; date: string; overdue: boolean } | null {
  if (!isActive(a)) return null;
  const today = todayIso(now);
  if (a.interviewDate && a.interviewDate >= today) return { kind: 'Interview', date: a.interviewDate, overdue: false };
  if (a.followUpDate) return { kind: 'Follow-up', date: a.followUpDate, overdue: daysBetween(today, a.followUpDate) < 0 };
  return null;
}

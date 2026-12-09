// src/app/models/cover-letter.ts
// A cover letter is stored as: body (HTML) + hiring manager + closing, per application.
// Everything else on the letter (your address block, date, recipient, subject, greeting, signature) is built from
// the application and your CV, so every letter has the same formal structure.

import { Application } from './application.model';
import { Profile } from './profile.model';
import { longDate, todayIso } from '../shared/utils/date';
import { htmlToPlainList, stripTags } from '../shared/utils/text';

export interface CoverLetterData {
  senderName: string;
  contactLine: string;        // email | phone | location
  linksLine: string;          // linkedin | portfolio | github
  date: string;               // "24 November 2026"
  recipientName: string;      // '' -> shown as "Hiring Manager"
  companyName: string;
  companyLocation: string;
  subject: string;            // "Application for <applied title>"
  salutation: string;         // "Dear Ms Kowalska," / "Dear Hiring Manager,"
  bodyHtml: string;
  closing: string;            // "Kind regards,"
  signatureName: string;
}

const t = (v?: string | null) => (v ?? '').trim();
const noScheme = (v?: string | null) => t(v).replace(/^https?:\/\//i, '').replace(/\/$/, '');
const isIso = (v?: string | null) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '');

export function buildCoverLetterData(
  app: Partial<Application>, profile?: Partial<Profile> | null, now: Date = new Date()
): CoverLetterData {
  const name = t(profile?.fullName);
  const recipient = t(app.letterRecipient);
  const title = t(app.appliedTitle);
  const links = profile?.socialLinks;
  return {
    senderName: name,
    contactLine: [profile?.email, profile?.phone, profile?.location].map(t).filter(Boolean).join('  |  '),
    linksLine: [links?.linkedin, links?.portfolio, links?.github].map(noScheme).filter(Boolean).join('  |  '),
    date: longDate(isIso(app.applyDate) ? app.applyDate : todayIso(now)),    // the day you applied
    recipientName: recipient,
    companyName: t(app.companyName),
    companyLocation: t(app.location),
    subject: title ? `Application for ${title}` : 'Job application',
    salutation: recipient ? `Dear ${recipient},` : 'Dear Hiring Manager,',
    bodyHtml: app.coverLetter ?? '',
    closing: `${app.letterClosing || 'Kind regards'},`,
    signatureName: name,
  };
}

/** the lines of the recipient block */
export const recipientLines = (l: CoverLetterData): { text: string; bold?: boolean }[] =>
  [{ text: l.recipientName || 'Hiring Manager' }, { text: l.companyName, bold: true }, { text: l.companyLocation }].filter((x) => x.text);

/** true when the text still contains something like "[describe an achievement]" that was never filled in */
export const hasPlaceholders = (html?: string | null): boolean => /\[[^\]]{3,}\]/.test(stripTags(html));

// ───────────── starter template ─────────────

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** whole years since your earliest job (from the CV), or 0 */
export function yearsOfExperience(experience: Profile['experience'] | undefined, now: Date = new Date()): number {
  const starts = (experience ?? []).map((e) => /^(\d{4})(?:-(\d{2}))?/.exec(e.startDate ?? '')).filter((m): m is RegExpExecArray => !!m)
    .map((m) => new Date(+m[1], (+(m[2] ?? 1)) - 1, 1).getTime());
  if (!starts.length) return 0;
  return Math.max(0, Math.floor((now.getTime() - Math.min(...starts)) / (365.25 * 86_400_000)));
}

const joinWords = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] ?? '');

/**
 * A professional 4-paragraph letter (opening · experience · why this company · closing) filled with what we know.
 * Things only you can write are left as [bracketed prompts]; download warns while any are left.
 */
export function starterCoverLetterHtml(
  app: Partial<Application>, profile?: Partial<Profile> | null, now: Date = new Date()
): string {
  const title = esc(t(app.appliedTitle) || 'open');
  const company = esc(t(app.companyName) || 'your company');
  const years = yearsOfExperience(profile?.experience, now);
  const skills = joinWords(
    (profile?.technicalSkills ?? []).flatMap((g) => htmlToPlainList(g.items).split(',').map(t).filter(Boolean)).slice(0, 4).map(esc)
  );
  const role = t(profile?.professionalTitle);
  const latest = [...(profile?.experience ?? [])].sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))[0];

  const who = role ? `As a ${esc(role)}` : 'As a professional';
  const opening = `I am writing to apply for the ${title} position at ${company}. ${who}${years ? ` with ${years}+ years of experience` : ''}${skills ? ` in ${skills}` : ''}, I am confident that I can make a meaningful contribution to your team.`;
  const experience = `In my most recent role${latest?.role ? ` as ${esc(latest.role)}${latest.company ? ` at ${esc(latest.company)}` : ''}` : ''}, I [describe one or two achievements with measurable results that match the requirements of this role].`;
  const why = `What attracts me to ${company} is [a specific reason: your product, mission, technology or culture]. I would bring [a key strength] to help your team [a goal from the job description].`;
  const closing = `I would welcome the opportunity to discuss how my experience can support ${company}. Thank you for your time and consideration.`;

  return [opening, experience, why, closing].map((p) => `<p>${p}</p>`).join('');
}

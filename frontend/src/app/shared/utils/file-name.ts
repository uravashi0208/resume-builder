// src/app/shared/utils/file-name.ts

const clean = (s: string) =>
  (s ?? '').normalize('NFC')
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, '')   // characters a file name may not contain
    .trim()
    .replace(/\s+/g, '_')                       // spaces -> underscore
    .replace(/_+/g, '_')
    .replace(/^[_.]+|[_.]+$/g, '');

/**
 * "Uravashiben Vagadiya" + "Senior Backend Engineer" -> "uravashiben_vagadiya_Senior_Backend_Engineer.pdf"
 * (name in lower case, the applied title exactly as typed, spaces become underscores)
 */
export function coverLetterFileName(fullName: string, appliedTitle: string): string {
  const name = clean(fullName).toLowerCase() || 'cover_letter';
  const title = clean(appliedTitle);
  return `${[name, title].filter(Boolean).join('_').slice(0, 120)}.pdf`;
}

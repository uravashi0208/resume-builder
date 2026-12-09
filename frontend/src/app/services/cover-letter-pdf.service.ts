// src/app/services/cover-letter-pdf.service.ts
// Builds the formal cover-letter PDF (text stays selectable) and downloads it.
// pdfmake + fonts are big, so they are loaded only when someone presses "Download PDF".

import { Injectable } from '@angular/core';
import { Application } from '../models/application.model';
import { Profile } from '../models/profile.model';
import { CoverLetterData, buildCoverLetterData } from '../models/cover-letter';
import { coverLetterFileName } from '../shared/utils/file-name';
import { htmlToPdfContent } from '../shared/utils/html-to-pdf';

const PAGE_W = 595.28;       // A4 in points
const MARGIN_X = 62;
const INK = '#1d1b3a';
const ACCENT = '#3626a7';

/** pdfmake document definition: header with your details, then date, recipient, subject, greeting, body, closing, signature */
export function buildCoverLetterDoc(l: CoverLetterData): any {
  const width = PAGE_W - 2 * MARGIN_X;
  const recipient = [
    { text: l.recipientName || 'Hiring Manager' },
    l.companyName && { text: l.companyName, bold: true },
    l.companyLocation && { text: l.companyLocation },
  ].filter(Boolean);

  return {
    pageSize: 'A4',
    pageMargins: [MARGIN_X, 56, MARGIN_X, 56],
    info: { title: `Cover letter – ${l.subject}`, author: l.senderName, subject: l.subject },
    defaultStyle: { font: 'Roboto', fontSize: 10.5, lineHeight: 1.35, color: '#222222' },
    content: [
      { text: l.senderName, fontSize: 21, bold: true, color: INK },
      l.contactLine && { text: l.contactLine, fontSize: 9.5, color: '#555555', margin: [0, 4, 0, 0] },
      l.linksLine && { text: l.linksLine, fontSize: 9.5, color: ACCENT, margin: [0, 2, 0, 0] },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 1.4, lineColor: ACCENT }], margin: [0, 10, 0, 22] },

      { text: l.date, margin: [0, 0, 0, 16] },
      { stack: recipient, margin: [0, 0, 0, 16] },
      { text: `Subject: ${l.subject}`, bold: true, margin: [0, 0, 0, 14] },
      { text: l.salutation, margin: [0, 0, 0, 10] },

      ...htmlToPdfContent(l.bodyHtml),

      { stack: [{ text: l.closing }, { text: l.signatureName, bold: true, fontSize: 11.5, margin: [0, 34, 0, 0] }], margin: [0, 6, 0, 0], unbreakable: true },
    ].filter(Boolean),
    footer: (page: number, pages: number) =>
      pages > 1 ? { text: `${page} / ${pages}`, alignment: 'center', fontSize: 8, color: '#999999', margin: [0, 18, 0, 0] } : null,
  };
}

@Injectable({ providedIn: 'root' })
export class CoverLetterPdfService {
  private pdfMake: any = null;

  /** loads pdfmake + its fonts once */
  private async load(): Promise<any> {
    if (this.pdfMake) return this.pdfMake;
    const [lib, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
    const pdfMake = (lib as any).default ?? lib;
    pdfMake.addVirtualFileSystem((fonts as any).default ?? fonts);
    return (this.pdfMake = pdfMake);
  }

  /** the pdfmake document (e.g. to read its bytes in tests) */
  async create(letter: CoverLetterData): Promise<any> {
    return (await this.load()).createPdf(buildCoverLetterDoc(letter));
  }

  /** saves "<name>_<Applied_Title>.pdf" through the browser's download */
  async download(letter: CoverLetterData, fileName: string): Promise<void> {
    await (await this.create(letter)).download(fileName);
  }

  /** one call for the pages: build the letter from the application + CV, name the file, download it */
  async downloadFor(app: Partial<Application>, profile?: Partial<Profile> | null): Promise<string> {
    const letter = buildCoverLetterData(app, profile);
    const fileName = coverLetterFileName(letter.senderName, app.appliedTitle ?? '');
    await this.download(letter, fileName);
    return fileName;
  }
}

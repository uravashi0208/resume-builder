// src/app/shared/utils/html-to-pdf.ts
// Turns the HTML of the rich editor (paragraphs, bold / italic / underline, links, bullet + numbered lists)
// into pdfmake content, so the PDF keeps the formatting that was typed.

type Style = { bold?: boolean; italics?: boolean; underline?: boolean; link?: string };
interface Run { text: string; bold?: boolean; italics?: boolean; decoration?: 'underline'; link?: string; color?: string; br?: boolean }

const BLOCKS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote']);
const LINK_COLOR = '#1a56db';

export function htmlToPdfContent(html: string | null | undefined): any[] {
  if (!html || !html.trim()) return [];
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const out: any[] = [];
  blocks(doc.body, out);
  return out;
}

/** runs of one element's inline content, keeping bold / italic / underline / link of the elements around them */
function inline(node: Node, style: Style): Run[] {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? '').replace(/[ \t\r\n]+/g, ' ');
    return text ? [{ text, ...apply(style) }] : [];
  }
  if (node.nodeType !== 1) return [];
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return [{ text: '\n', br: true }];
  const next: Style = { ...style };
  if (tag === 'strong' || tag === 'b' || /^h[1-6]$/.test(tag)) next.bold = true;
  if (tag === 'em' || tag === 'i') next.italics = true;
  if (tag === 'u') next.underline = true;
  if (tag === 'a' && el.getAttribute('href')) next.link = el.getAttribute('href')!;
  return Array.from(el.childNodes).flatMap((c) => inline(c, next));
}

function apply(s: Style): Partial<Run> {
  return {
    ...(s.bold ? { bold: true } : {}),
    ...(s.italics ? { italics: true } : {}),
    ...(s.underline || s.link ? { decoration: 'underline' as const } : {}),
    ...(s.link ? { link: s.link, color: LINK_COLOR } : {}),
  };
}

/** collapses double spaces, trims the line ends, drops empty runs */
function tidy(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const prev = out[out.length - 1];
    let text = r.text;
    if (!r.br && (!prev || prev.br || /\s$/.test(prev.text))) text = text.replace(/^\s+/, '');
    if (text) out.push({ ...r, text });
  }
  while (out.length && !out[out.length - 1].br && /^\s*$/.test(out[out.length - 1].text)) out.pop();
  if (out.length) { const last = out[out.length - 1]; if (!last.br) last.text = last.text.replace(/\s+$/, ''); }
  return out.map(({ br, ...rest }) => rest);
}

function blocks(parent: Element, out: any[]): void {
  let loose: Run[] = [];                       // text / inline tags that sit directly between block elements
  const flush = () => {
    const runs = tidy(loose);
    if (runs.length) out.push({ text: runs, margin: [0, 0, 0, 8] });
    loose = [];
  };

  parent.childNodes.forEach((node) => {
    if (node.nodeType !== 1) { loose.push(...inline(node, {})); return; }
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      flush();
      out.push(list(el, tag));
    } else if (BLOCKS.has(tag)) {
      flush();
      const runs = tidy(inline(el, {}));
      if (!runs.length) return;
      const align = el.style?.textAlign;
      out.push({ text: runs, margin: [0, 0, 0, 8], ...(align && ['left', 'center', 'right', 'justify'].includes(align) ? { alignment: align } : {}) });
    } else {
      loose.push(...inline(el, {}));
    }
  });
  flush();
}

function list(el: HTMLElement, tag: 'ul' | 'ol'): any {
  const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li').map((li) => {
    const inner: any[] = [];
    blocks(li as HTMLElement, inner);          // <li><p>text</p><ul>nested</ul></li> or <li>text</li>
    inner.forEach((b) => { if (b.margin) b.margin = [0, 0, 0, 2]; });
    return inner.length === 1 ? inner[0] : { stack: inner };
  });
  return { [tag]: items, margin: [0, 0, 0, 8] };
}

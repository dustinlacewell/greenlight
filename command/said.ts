/** What the patron said of a place, wherever the page lies on which it was written down. Lines of text, newest first. */
import type { HeartRow } from '../core/formats/hearts.ts';
import { notes } from '../core/formats/notes.ts';
import { liesIn, sent } from '../core/formats/sent.ts';
import { byName } from '../core/formats/text.ts';
import { verdicts, workOf, type Verdict } from '../core/formats/verdicts.ts';
import { allVerdicts } from '../core/pages.ts';
import { page, verdictPages, type Production } from '../core/production.ts';
import { hearts } from './waiting.ts';

const belongs = (p: Production, file: string, where: string): boolean => liesIn(file, p.paths.output, where);

/** A file says itself where it belongs. One that lies outside the output belongs to the area of its page. */
export function verdictsOn(p: Production, where: string): string[] {
  const found = verdictPages(p).flatMap(({ name, page: path }) => verdicts(page(p, path))
    .filter((v) => belongs(p, v.file, where) || (name === where && !v.file.startsWith(`${p.paths.output}/`))));
  return found.sort((a, b) => byName(b.at, a.at)).map(verdictLine);
}

function verdictLine(v: Verdict): string {
  const more = (v.pictures && `\n  shown with it: ${v.pictures}`) + (v.cameOfIt && `\n  what came of it: ${v.cameOfIt}`);
  return `- ${v.grade}: "${v.words}" (${v.at}, ${workOf(v)})${more}`;
}

/** A note names the area, the piece or the film; a piece may be named without its area. */
export function notesOn(p: Production, where: string): string[] {
  const names = ['film', where, ...where.split('/')];
  return notes(page(p, p.pages.notes)).reverse().filter((n) => names.includes(n.about))
    .map((n) => `- ${n.at}, ${n.about}: ${n.words}${n.answer ? `\n  answered: ${n.answer}` : ''}`);
}

export const heartsOn = (p: Production, where: string): HeartRow[] => hearts(p).reverse().filter((h) => belongs(p, h.file, where));

export function shownOn(p: Production, where: string): string[] {
  const said = new Set(allVerdicts(p).map((v) => v.file));
  return sent(page(p, p.pages.sent)).filter((s) => !said.has(s.file) && belongs(p, s.file, where)).map((s) => `- ${s.at}, ${s.file}: ${s.note}`);
}

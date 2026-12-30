/** The table "What we can do now" of a journal, and the two sides of its argument. Pure. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import { chapter } from './journal.ts';
import { upper } from './words.ts';

/** `best`: files as the journal names them. `part`: where the skill lies, as named there. */
export interface SkillRow { name: string; more?: string; part?: string; best: string[]; words?: string; grade?: Grade }

const MEDIA = /[\w./-]+\.(?:png|jpe?g|webp|mp4|webm)\b/gi;
const bare = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
const cells = (line: string) => line.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim());

/** "Fog: near and far are one wall": the name, and what is said of it. A name of many words breaks at its first comma. */
function named(cell: string): Pick<SkillRow, 'name' | 'more'> {
  const said = bare(cell);
  const cut = /^(.{4,70}?)(?:: | \(|; )(.+?)\)?$/.exec(said) ?? (said.length > 60 ? /^(.{12,60}?), (.+)$/.exec(said) : null);
  return cut ? { name: upper(cut[1]), more: upper(cut[2]) } : { name: upper(said) };
}

export function skillsOf(journal: string): SkillRow[] {
  const rows = (chapter(journal, /what we can do now/i) ?? '').split('\n').filter((l) => /^\s*\|/.test(l)).map(cells);
  return rows.slice(2).filter((r) => r.length > 1 && r[0]).map((r) => {
    const best = r[r.length - 1];
    const grade = /\b(loved|liked|mixed|refused)\b/i.exec(best.replace(/not \w+/gi, ''))?.[1].toLowerCase() as Grade | undefined;
    const words = /["“]([^"”]{3,})["”]/.exec(best)?.[1];
    // Words in quotation marks that only name a mark are the mark.
    const quote = words && words.toLowerCase() !== grade ? { words } : {};
    const part = /[`(]([\w./-]+)[`)]/.exec(r[1] ?? '')?.[1];
    return { ...named(r[0]), ...(part ? { part } : {}), best: best.match(MEDIA) ?? [], ...quote, ...(grade ? { grade } : {}) };
  });
}

export interface Quarrel { question?: string; sides: { name: string; says: string }[]; since: { name: string; says: string }[]; page?: string }
const LEAD = /(?:^|\n|\s)(?:\*\*([^*\n]{2,60}?)([.:])\*\*|[-*] \*([^*\n]{2,60}?)([.:])\*)\s*/g;

/** `heading`: "5. The argument: must wood be old?" */
export function quarrelOf(journal: string): Quarrel | undefined {
  const text = chapter(journal, /the argument/i);
  if (!text) return;
  const heading = /^## .*the argument(?::\s*(.+))?$/im.exec(journal)?.[1] ?? /\*\*([^*]+\?)\*\*/.exec(text)?.[1];
  const leads = [...text.matchAll(LEAD)];
  const all = leads.map((m, i) => ({ name: upper(m[1] ?? m[3]), end: m[2] ?? m[4], says: bare(text.slice(m.index + m[0].length, leads[i + 1]?.index ?? text.length).split(/\n\s*\n/)[0].replace(/\n\s*[-*] /g, ' ')) }));
  const sides = all.filter((s) => s.end === '.').slice(0, 2).map(({ name, says }) => ({ name, says }));
  if (sides.length < 2) return;
  const page = /`((?:open|argument)\/[\w./-]+)`/.exec(text)?.[1].replace(/\/$/, '');
  return { ...(heading ? { question: upper(bare(heading)) } : {}), sides, since: all.filter((s) => s.end === ':' && !/^[\w./-]+\.?$/.test(s.says)).map(({ name, says }) => ({ name, says })), ...(page ? { page } : {}) };
}

const plainly = (text: string) => text.toLowerCase().replace(/^(the|a|an) /, '').replace(/[^a-z0-9 ]+/g, ' ').trim();
/** The technique that tells of a skill: the one of its name, else the one whose first picture is its best, else the one that names its part in the stock. */
export function techniqueOf<P extends { title: string; low: string }>(pages: P[], of: { name: string; picture?: string; stock?: string }): P | undefined {
  const name = plainly(of.name);
  const file = of.picture?.slice(of.picture.lastIndexOf('/') + 1).toLowerCase();
  const titled = (p: P) => { const t = plainly(p.title); return t === name || t.startsWith(`${name} `) || (t.includes(' ') && name.startsWith(`${t} `)); };
  return pages.find(titled)
    ?? (file && file !== 'proof.png' ? pages.find((p) => p.low.match(MEDIA)?.[0].endsWith(file)) : undefined)
    ?? (of.stock ? pages.find((p) => p.low.includes(`stock/${of.stock}`)) : undefined);
}

/** Two sides and just two pictures: a side is known by the file of its name, and the other picture is the other side's. */
export function facing<P extends { path: string }>(sides: { name: string }[], pictures: P[]): [P, P] | undefined {
  if (pictures.length !== 2 || sides.length !== 2) return;
  const names = (side: number, p: P) => p.path.toLowerCase().slice(p.path.lastIndexOf('/')).includes(sides[side].name.toLowerCase().split(' ').pop()!);
  const [a, b] = pictures;
  if (names(0, a) || names(1, b)) return [a, b];
  if (names(0, b) || names(1, a)) return [b, a];
}

/** Numbered items: the bold name, and the rest. */
export const namedItems = (text: string): { name: string; says: string }[] =>
  text.split(/^(?=(?:[-*]|\d+\.) )/m).flatMap((t) => { const m = /^(?:[-*]|\d+\.) \*\*(.+?)[.:]?\*\*[.:]?\s*([\s\S]*)$/.exec(t.trim()); return m ? [{ name: bare(m[1]), says: bare(m[2].split(/\n\s*\n/)[0]) }] : []; });

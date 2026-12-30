/** The crew's pages, read for "Made how": sentences, sections, tables and reviews. Pure. */
import { DIR } from '../../shared/folders.ts';
import type { StudioTurn } from '../../shared/studio-types.ts';

/** Marks off, file names off: what is left can be read by somebody who never saw the disk. */
export const plain = (s: string): string => s
  .replace(/\s*\((?=[^()]*(?:\/|\.(?:png|mp4|md|py|cu|npz|wav)\b))[^()]*\)/g, '')
  .replace(/(?:[A-Za-z]:\/)?(?:[\w.*-]+\/)+(?:[\w.*-]*[\w*-])?/g, (m) => (/\.\w{2,4}$|\/$|\*$|^[A-Za-z]:/.test(m) || m.split('/').length > 2 ? '' : m))
  .replace(/\*\*|`/g, '').replace(/(^|\s)\*(\S[^*]*)\*/g, '$1$2').replace(/[ \t]+/g, ' ').replace(/ +([.,;:])/g, '$1')
  // "Old and new: a/b.png." leaves a colon that names nothing any more
  .replace(/[:,;]+(?=[.;]|$)/gm, '').trim();

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const sentences = (s: string): string[] =>
  s.replace(/\s+/g, ' ').trim().split(/(?<=[.!?]["”]?)\s+(?=["“A-Z0-9(])/).filter(Boolean);
export const first = (s: string): string => sentences(plain(s))[0] ?? '';
/** A point's first sentence; where that is only a heading such as "PACE.", the next one with it. */
const gist = (s: string): string => { const [a = '', b] = sentences(plain(s)); return a.length < 10 && b ? `${a} ${b}` : a; };

/** The text under a heading that matches, up to the next heading as high or higher. */
export function section(text: string, head: RegExp): { head: string; body: string } | undefined {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const from = lines.findIndex((l) => /^#+ /.test(l) && head.test(l.replace(/^#+ /, '')));
  if (from < 0) return;
  const level = lines[from].indexOf(' ');
  const end = lines.findIndex((l, i) => i > from && /^#+ /.test(l) && l.indexOf(' ') <= level);
  return { head: lines[from].slice(level + 1), body: lines.slice(from + 1, end < 0 ? undefined : end).join('\n').trim() };
}

/** A page's front and first section: what it says it is about, where it names the film it answers. */
export function opening(text: string): string {
  const all = text.replace(/\r\n?/g, '\n');
  const cut = [...all.matchAll(/^## /gm)][1]?.index;
  return cut ? all.slice(0, cut) : all;
}
export const filmsNamed = (text: string): string[] =>
  [...text.matchAll(/(?:[\w.-]+\/)+[\w.-]+\.(?:mp4|png|jpg|webm)\b/g)].map(([path]) => {
    // A path from the top of the disk is told from the top of the production.
    const from = path.indexOf(`${DIR.output}/`);
    return from > 0 ? path.slice(from) : path;
  });

/** The cells of a markdown table's rows, the head row first. */
export function table(text: string): string[][] {
  return text.split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l)).map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim()))
    .filter((c) => !c.every((x) => /^:?-+:?$/.test(x)));
}

/** What a turn says the patron said, in quotes. */
export const quoted = (text: string): string[] =>
  [...text.matchAll(/[Pp]atron[^"\n]{0,90}"([^"]{12,400})"/g)].map((m) => m[1].trim());

export interface Review { hour: string; points: string[]; yours: string[] }
/** A review: a director's turn with numbered points. */
export function reviews(turns: StudioTurn[]): Review[] {
  return turns.slice(1).filter((t) => t.who === 'director').flatMap((t) => {
    const numbered = [...t.text.matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]);
    if (!numbered.length) return [];
    return [{ hour: t.hour, points: numbered.filter((p) => !quoted(p).length).map(gist).filter(Boolean), yours: quoted(t.text) }];
  });
}

const PLACEHOLDER = /^(the|a|an|of|and)$/;
/** Their words, shortened: from the first sentence that names the work, else from the start, to about 170 letters. */
export function theirWords(words: string, title: string): string {
  const all = sentences(words);
  const keys = title.toLowerCase().split(/\W+/).filter((w) => w.length > 3 && !PLACEHOLDER.test(w));
  const hit = all.findIndex((s) => keys.some((k) => s.toLowerCase().includes(k)));
  let out = '';
  for (const s of all.slice(Math.max(0, hit))) {
    if (out && out.length + s.length > 170) break;
    out = out ? `${out} ${s}` : s;
  }
  return clip(out, 220);
}

/** Cut at a word, and said to be cut. */
export const clip = (s: string, most: number): string => (s.length <= most ? s : `${s.slice(0, s.lastIndexOf(' ', most))} …`);

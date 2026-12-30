/** FILM.seen.md: what strangers who were told nothing saw in a film, next to what its maker meant (docs/formats/first-sight.md). Pure. */
import { filmMark, isStranger, lineOf } from '../../../core/formats/first-sight.ts';
import { flat } from '../../../core/formats/text.ts';
import { frontMatter } from '../../../core/formats/pages.ts';

export interface Told { name: string; lines: string[] }
export interface FirstSight {
  meant: string;
  verdict?: 'same' | 'partly' | 'no';
  /** what nobody saw, and why the film goes to the patron all the same */
  missed?: string; anyway?: string;
  strangers: Told[];
  /** what the reader said who compared them */
  compared: string[];
  /** of the film they saw */
  mark?: string;
}

const COMPARED = /^the reader/i;
const linesOf = (text: string): string[] => text.split(/\n+/).map((l) => flat(l.replace(/^\s*(?:\d+\.|[-*])\s+/, ''))).filter(Boolean);

export function readFirstSight(text: string): FirstSight | undefined {
  const [, ...parts] = frontMatter(text).body.split(/^## +/m);
  const said = (name: string) => flat(lineOf(text, name));
  const told = parts.map((p) => { const cut = p.indexOf('\n'); return { name: flat(cut < 0 ? p : p.slice(0, cut)), lines: linesOf(cut < 0 ? '' : p.slice(cut)) }; });
  const strangers = told.filter((t) => isStranger(t.name) && t.lines.length);
  const meant = said('meant');
  if (!meant && !strangers.length) return;
  const verdict = /^(same|partly|no)\b/.exec(said('verdict'))?.[1] as FirstSight['verdict'];
  const [missed, anyway] = [said('nobody saw'), said('goes all the same')];
  const mark = filmMark(text) || undefined;
  return { meant, strangers, compared: told.find((t) => COMPARED.test(t.name))?.lines ?? [],
    ...(verdict ? { verdict } : {}), ...(missed ? { missed } : {}), ...(anyway ? { anyway } : {}), ...(mark ? { mark } : {}) };
}

/** The talk as it stands on the page: days between the messages, and each question together with its answer. Pure. */
import type { Said, Standing } from '../../shared/director.ts';
import { filmPaths } from './named.ts';

export type Row =
  | { is: 'day'; key: string; ts: number }
  | { is: 'words'; key: string; one: Said; ts: number; /** the same person goes on, within a few minutes */ goesOn: boolean; files: string[] }
  | { is: 'question'; key: string; one: Said; ts: number; /** missing: never decided */ answer?: Said }
  | { is: 'note'; key: string; one: Said; ts: number };

const NEAR = 5 * 60_000;
export const timeOf = (at: string): number => Date.parse(at.replace(' ', 'T')) || 0;

/** `open`: the questions that still wait; they stand above the writing box, not here. */
export function rowsOf(said: Said[], open: Set<string> = new Set()): Row[] {
  const answers = new Map(said.filter((s) => s.kind === 'answer').map((s) => [s.to, s]));
  const rows: Row[] = [];
  let day = '';
  let last: Said | undefined;
  for (const one of said) {
    if (one.kind === 'answer' || (one.kind === 'question' && open.has(one.id))) continue;
    const ts = timeOf(one.at);
    if (one.at.slice(0, 10) !== day) {
      day = one.at.slice(0, 10);
      rows.push({ is: 'day', key: day, ts });
      last = undefined;
    }
    if (one.kind === 'question') {
      rows.push({ is: 'question', key: one.id, one, ts, answer: answers.get(one.id) });
      last = undefined;
    } else if (one.who === 'site') {
      rows.push({ is: 'note', key: one.id, one, ts });
      last = undefined;
    } else {
      rows.push({ is: 'words', key: one.id, one, ts, goesOn: last?.who === one.who && ts - timeOf(last.at) < NEAR, files: one.who === 'director' ? filmPaths(one.words) : [] });
      last = one;
    }
  }
  return rows;
}

/** What comes from the server joins what is here already: each message once, in its order. */
export function joined(here: Said[], came: Said[]): Said[] {
  const known = new Set(here.map((s) => s.id));
  const fresh = came.filter((s) => !known.has(s.id));
  return fresh.length ? [...here, ...fresh] : here;
}

/** The one quiet line. */
export function nowWords({ state, doing, asked, atWork, trouble }: Standing): string {
  if (asked.length) return 'Waits for your answer';
  if (state === 'working') return doing ?? 'Thinks';
  if (atWork.some((t) => t.maker)) return 'Waits for its makers. You can write';
  if (state === 'asleep' && trouble) return 'Not running';
  return state === 'asleep' ? 'Asleep. It wakes when you write' : 'Ready';
}
/** "2 makers and 1 program at work" */
export function workWords(atWork: Standing['atWork']): string {
  const makers = atWork.filter((t) => t.maker).length;
  const programs = atWork.length - makers;
  const count = (n: number, what: string) => (n ? `${n} ${what}${n === 1 ? '' : 's'}` : '');
  return `${[count(makers, 'maker'), count(programs, 'program')].filter(Boolean).join(' and ')} at work`;
}

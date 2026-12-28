/** How a line of the queue or the board finds its folder, its talk and its name. Pure. */
import type { BoardRow } from '../../shared/types.ts';
import { isCritic, type TalkRow } from './studio-talks.ts';

const QUIET = new Set(('a an the of and in on at to for with what it its is are as by from one film films clip clips still stills place picture pictures '
  + 'frame frames mp4 png maker makers builder builders trade studio areas output build work second third two three four five').split(' '));
/** The words that tell things apart, without the s of many. */
export const tokens = (text: string): string[] => [...new Set(text.toLowerCase().split(/[^a-z0-9]+/)
  .filter((w) => w.length > 1 && !QUIET.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)))];

/** How well a folder answers to some words: each word found in its path, more where it stands near the end. */
export function answers(words: string[], path: string): number {
  const parts = path.split('/').map(tokens);
  return words.reduce((sum, w) => {
    const at = parts.findLastIndex((p) => p.includes(w));
    return sum + (at < 0 ? 0 : 1 + (at / parts.length) * 0.5);
  }, 0);
}

export interface Ticket { key: string; who: string; what: string; pid: number; came: number; since?: number }
/** One ticket of the queue: json, filled up with blanks. */
export function readTicket(key: string, raw: string): Ticket | undefined {
  try {
    const d = JSON.parse(raw);
    if (typeof d.who !== 'string' || typeof d.pid !== 'number' || typeof d.came !== 'number') return;
    return { key, who: d.who, what: String(d.what ?? ''), pid: d.pid, came: d.came * 1000, since: typeof d.since === 'number' ? d.since * 1000 : undefined };
  } catch { return; }
}

/** The last "30 of 178" a program wrote. */
export function countIn(log: string): { done: number; of: number } | undefined {
  const m = [...log.matchAll(/\b(\d{1,5}) of (\d{1,5})\b/g)].pop();
  const [done, of] = m ? [+m[1], +m[2]] : [0, 0];
  return of > 1 && done <= of ? { done, of } : undefined;
}

/** When the rest stands, at the pace the last pictures landed with, turns of others counted in. `times`: of its pictures. */
export function readyAt(times: number[], left: number, now: number): number | undefined {
  const t = times.filter((x) => now - x < 45 * 60_000).sort((a, b) => a - b);
  if (left < 1 || t.length < 4) return left < 1 ? now : undefined;
  return now + left * ((now - t[0]) / t.length);
}

const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T'));
const COUNT: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6 };
export const howMany = (who: string): number => COUNT[/\b(two|three|four|five|six)\b/i.exec(who)?.[1].toLowerCase() ?? ''] ?? 1;

/**
 * The talks a row of the board stands for. The director writes the row within some minutes of sending the maker off;
 * where the row speaks of several makers, each has a talk of its own.
 */
export function talksFor(row: BoardRow, talks: TalkRow[], taken: Set<string>): TalkRow[] {
  const words = tokens(`${row.scene} ${row.who} ${row.due}`);
  const near = talks.filter((t) => !taken.has(t.page) && (!isCritic(t.title) || isCritic(row.who))).map((t) => {
    const off = Math.abs(at(t.start) - row.began) / 60_000;
    const said = tokens(`${t.title} ${t.works.join(' ')}`);
    return { t, off, score: words.filter((w) => said.includes(w)).length - off / 8 };
  }).filter((x) => x.off <= 15 && x.score > 0.2).sort((a, b) => b.score - a.score);
  return near.slice(0, howMany(row.who)).map((x) => x.t);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Boat builder: the hull tips" is, for them, "The hull tips". */
export const nameOf = (title: string): string => cap(title.replace(/^[^:]{1,40}:\s*/, '').trim() || title);

/** The department: the one whose book the maker was given, else the one whose first word the board or the talk says. `ids`: all there are. */
export function deptOf(row: Pick<BoardRow, 'who' | 'scene' | 'stage'>, talk?: Pick<TalkRow, 'title' | 'works'>, ids: string[] = []): string | undefined {
  if (row.stage === 'handbook') return said(row.who);
  const book = talk?.works.map((w) => /^departments\/([\w-]+)/.exec(w)?.[1]).find((d) => d && d !== 'production');
  const by = (text = '') => { const words = tokens(text); return ids.find((id) => tokens(id.split('-')[0]).some((w) => words.includes(w))); };
  const id = book ?? by(row.who) ?? by(talk?.title);
  return id && cap(id.replaceAll('-', ' '));
}
/** Without the crew's signs. */
export const said = (words: string): string => cap(words.replace(/\s*\([A-Z]\d+\)/g, '').replace(/[*`]/g, '')
  .replace(/[:,]? an? (yes|no) of \d\d:\d\d/i, '').replace(/^the patron:\s*/i, '').replace(/\bthe patron\b/gi, 'you').trim());

/** What a maker does: the talk's own name, and what it must hand over; without a talk the board's words alone. */
export function workWords(row: Pick<BoardRow, 'who' | 'due' | 'stage'>, talk?: Pick<TalkRow, 'title'>): { what: string; hands?: string } {
  if (row.stage === 'handbook') return { what: 'Writes the handbooks' };
  const [due, own] = [said(row.due), /:\s*(.+)$/.exec(row.who)?.[1]];
  if (talk && howMany(row.who) > 1) return { what: nameOf(talk.title) };
  const what = talk ? nameOf(talk.title) : own && said(own);
  return what && !due.toLowerCase().startsWith(what.toLowerCase()) ? { what, hands: due } : { what: what ?? due };
}

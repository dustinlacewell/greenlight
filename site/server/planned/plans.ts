/** The planned events as plain data: what is due, and what each change makes of them (docs/formats/planned.md). Pure. */
import { MOST_PLANS, MOST_PLAN_WORDS, MOST_TITLE, type LastRun, type Planned, type When } from '../../shared/at-work.ts';
import type { TroubleKind } from '../../shared/director.ts';
import { flat } from '../read/text.ts';
import { Refused } from '../write/ops.ts';
import { nextAfter, readWhen, whenWords } from './when.ts';

/** As it lies on the disk. `from`: only times after it count; it is set anew by each run, each change of the time and each new start after a pause.
 *  `again`: its last turn broke off, and it comes once more then, before any other time. `tried`: that was so already for a reason that is not the limit. */
export interface Plan { id: string; title: string; words: string; when: When; from: number; paused?: boolean; last?: LastRun; again?: number; tried?: boolean }
/** Why a turn broke off. `until`: when the plan is free again, where that is known. */
export interface Broke { why: string; kind?: TroubleKind; until?: number }

const MINUTE = 60_000;
/** Later than this it is said that it comes late. */
const LATE = 5 * MINUTE;
/** So long one that is over stays in the list. */
const KEPT = 7 * 24 * 60 * MINUTE;
/** A run that lies further ahead than any clock is set by hand or by the season: the clock was wrong, and is right again. */
const WRONG = 26 * 60 * MINUTE;
/** After a turn that broke off. */
const SOON = 5 * MINUTE;
/** After the limit, where nobody knows when it is reset. */
const LOOKS = 30 * MINUTE;
/** No limit lasts longer than a week. */
const LONGEST = 8 * 24 * 60 * MINUTE;

/** Pages of an earlier or later form may hold what is no event: it is left where it is, and never due. */
export function isPlan(v: unknown): v is Plan {
  const p = v as Plan | null;
  return !!p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string' && typeof p.words === 'string' && typeof p.from === 'number' && (p.again === undefined || typeof p.again === 'number') && !!readWhen(p.when);
}
export const nextOf = (p: Plan): number | undefined => (p.paused ? undefined : p.again ?? nextAfter(p.when, p.from));
const fresh = ({ again, tried, ...p }: Plan): Plan => p;

/** `plan`: as it stood before. With `again` it is handed over once more. */
export interface Due { plan: Plan; at: number; late: boolean }
/** Those that are due now, each once however often it was missed, and the list as it stands when they are handed over. */
export function takeDue(plans: Plan[], now: number): { due: Due[]; plans: Plan[] } {
  const due: Due[] = [];
  const kept = plans.flatMap((p): Plan[] => {
    if (!isPlan(p)) return [p];
    if (p.from - now > WRONG) return [{ ...p, from: now }];
    if (p.again !== undefined && p.again - now > LONGEST) return [{ ...p, again: now }];
    const at = nextOf(p);
    if (at === undefined) return !p.paused && p.last && now - p.last.at > KEPT ? [] : [p];
    if (at > now) return [p];
    const late = now - at > LATE;
    due.push({ plan: p, at, late });
    return [{ ...fresh(p), ...(p.again !== undefined && p.tried ? { tried: true } : {}), from: now, last: { at: now, how: 'handed', ...(late ? { late } : {}) } }];
  });
  // The very same list where nothing changed: then nothing is written.
  return { due, plans: kept.length === plans.length && kept.every((p, i) => p === plans[i]) ? plans : kept };
}
function endedOne(p: Plan, last: LastRun, now: number, broke?: Broke): Plan {
  if (!broke) return { ...fresh(p), last: { ...last, how: 'done' } };
  const { why, kind, until } = broke;
  // The limit is no fault of the event: it waits for the reset, as often as it must.
  if (kind === 'limit') return { ...p, again: until && until > now && until - now < LONGEST ? until + MINUTE : now + LOOKS, last: { ...last, how: 'again', why } };
  return p.tried ? { ...fresh(p), last: { ...last, how: 'failed', why } } : { ...p, again: now + SOON, tried: true, last: { ...last, how: 'again', why } };
}
/** The turn in which they were handed over has ended, or broke off. */
export const ended = (plans: Plan[], now: number, broke?: Broke): Plan[] => (plans.some((p) => p.last?.how === 'handed')
  ? plans.map((p) => (p.last?.how === 'handed' ? endedOne(p, p.last, now, broke) : p)) : plans);

function titleOf(v: unknown): string {
  const title = typeof v === 'string' ? flat(v) : '';
  if (!title) throw new Refused('a planned event needs a title');
  if (title.length > MOST_TITLE) throw new Refused(`the title is longer than ${MOST_TITLE} signs`);
  return title;
}
function wordsOf(v: unknown): string {
  const words = typeof v === 'string' ? v.replaceAll('\r\n', '\n').trim() : '';
  if (!words) throw new Refused('say what the director should do');
  if (words.length > MOST_PLAN_WORDS) throw new Refused(`what the director should do is longer than ${MOST_PLAN_WORDS} signs`);
  return words;
}
function timeOf(v: unknown, now: number): When {
  const when = readWhen(v);
  if (!when) throw new Refused('that is not a time an event can have');
  if (nextAfter(when, now) === undefined) throw new Refused('that time is over');
  return when;
}
function changed(plans: Plan[], id: unknown, change: (p: Plan) => Plan): Plan[] {
  if (!plans.some((p) => isPlan(p) && p.id === id)) throw new Refused('this event is not planned any more');
  return plans.map((p) => (p.id === id ? change(p) : p));
}

type Given = Record<string, unknown>;
export function added(plans: Plan[], { title, words, when }: Given, id: string, now: number): Plan[] {
  if (plans.length >= MOST_PLANS) throw new Refused(`more than ${MOST_PLANS} events cannot be planned`);
  return [...plans, { id, title: titleOf(title), words: wordsOf(words), when: timeOf(when, now), from: now }];
}
/** What is not given stays as it is. */
export const altered = (plans: Plan[], { id, title, words, when }: Given, now: number): Plan[] => changed(plans, id, (p) => ({
  ...(when === undefined ? p : fresh(p)), ...(title === undefined ? {} : { title: titleOf(title) }), ...(words === undefined ? {} : { words: wordsOf(words) }),
  ...(when === undefined ? {} : { when: timeOf(when, now), from: now }),
}));
/** What was missed while it was paused is not made up for. */
export const paused = (plans: Plan[], { id, paused: rests }: Given, now: number): Plan[] => {
  if (typeof rests !== 'boolean') throw new Refused('paused or not?');
  return changed(plans, id, ({ paused: before, ...p }) => (rests ? { ...p, paused: true } : before ? { ...(p.again !== undefined && p.again > now ? p : fresh(p)), from: now } : p));
};
export const dropped = (plans: Plan[], { id }: Given): Plan[] => { changed(plans, id, (p) => p); return plans.filter((p) => p.id !== id); };

/** As the page shows them: what comes next first, then those that rest or are over. */
export const shown = (plans: Plan[]): Planned[] => plans.filter(isPlan).map((p): Planned => {
  const next = nextOf(p);
  return { id: p.id, title: p.title, words: p.words, when: p.when, whenWords: whenWords(p.when), ...(next === undefined ? {} : { next }), paused: !!p.paused, ...(p.last ? { last: p.last } : {}) };
}).sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity) || 0);

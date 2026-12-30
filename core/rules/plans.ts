/** The planned events as plain data: what is due, and what each change makes of them (docs/formats/planned.md). Pure. */
import { flat } from '../formats/text.ts';
import { MOST_PLANS, MOST_PLAN_WORDS, MOST_TITLE, nextAfter, readWhen, whenWords, type LastRun, type Plan, type When } from '../formats/planned.ts';
import { Refused } from '../refused.ts';

/** An event as it is shown. */
export interface Planned {
  id: string;
  title: string;
  /** what the director should do */
  words: string;
  when: When;
  /** `when` in plain words: "every day at 09:00" */
  whenWords: string;
  /** the next time; missing: paused, or it is over */
  next?: number;
  paused: boolean;
  last?: LastRun;
  /** it stands in the settings of the production (director.hour): it is only shown, and cannot be changed here */
  fixed?: boolean;
}

const MINUTE = 60_000;
/** Later than this it is said that it comes late. */
const LATE = 5 * MINUTE;
/** So long one that is over stays in the list. */
const KEPT = 7 * 24 * 60 * MINUTE;
/** A run that lies further ahead than any clock is set by hand or by the season: the clock was wrong, and is right again. */
const WRONG = 26 * 60 * MINUTE;
/** No limit lasts longer than a week. */
const LONGEST = 8 * 24 * 60 * MINUTE;

/** Pages of an earlier or later form may hold what is no event: it is left where it is, and never due. */
export function isPlan(v: unknown): v is Plan {
  const p = v as Plan | null;
  return !!p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string' && typeof p.words === 'string' && typeof p.from === 'number' && (p.again === undefined || typeof p.again === 'number') && !!readWhen(p.when);
}
export const nextOf = (p: Plan): number | undefined => (p.paused ? undefined : p.again ?? nextAfter(p.when, p.from));
/** Without the second try after a turn that broke off; `tried` counted them in an earlier form. */
const fresh = ({ again, tried, ...p }: Plan & { tried?: unknown }): Plan => p;

/** `plan`: as it stood before. With `again` it is handed over once more. */
export interface Due { plan: Plan; at: number; late: boolean }
/** Those that are due now, each once however often it was missed, and the list as it stands when they are handed over. `held`: these are left as they are. */
export function takeDue(plans: Plan[], now: number, held: ReadonlySet<string> = new Set()): { due: Due[]; plans: Plan[] } {
  const due: Due[] = [];
  const kept = plans.flatMap((p): Plan[] => {
    if (!isPlan(p) || held.has(p.id)) return [p];
    if (p.from - now > WRONG) return [{ ...p, from: now }];
    if (p.again !== undefined && p.again - now > LONGEST) return [{ ...p, again: now }];
    const at = nextOf(p);
    if (at === undefined) return !p.paused && p.last && now - p.last.at > KEPT ? [] : [p];
    if (at > now) return [p];
    const late = now - at > LATE;
    due.push({ plan: p, at, late });
    return [{ ...fresh(p), from: now, last: { at: now, due: at, how: 'handed', ...(late ? { late } : {}) } }];
  });
  // The very same list where nothing changed: then nothing is written.
  return { due, plans: kept.length === plans.length && kept.every((p, i) => p === plans[i]) ? plans : kept };
}
function titleOf(v: unknown): string {
  const title = typeof v === 'string' ? flat(v) : '';
  if (!title) throw new Refused('a planned event needs a title');
  if ([...title].length > MOST_TITLE) throw new Refused(`the title is longer than ${MOST_TITLE} signs`);
  return title;
}
function wordsOf(v: unknown): string {
  const words = typeof v === 'string' ? v.replaceAll('\r\n', '\n').trim() : '';
  if (!words) throw new Refused('say what the director should do');
  if ([...words].length > MOST_PLAN_WORDS) throw new Refused(`what the director should do is longer than ${MOST_PLAN_WORDS} signs`);
  return words;
}
function timeOf(v: unknown, now: number): When {
  const when = readWhen(v);
  if (!when) throw new Refused('that is not a time an event can have');
  if (nextAfter(when, now) === undefined) throw new Refused('that time is over');
  return when;
}
function changed(plans: Plan[], id: unknown, change: (p: Plan) => Plan): Plan[] {
  // An entry that is no event can be changed by its ID too: else nobody could drop it.
  const meant = (p: Plan | null): boolean => p?.id === id;
  if (!plans.some(meant)) throw new Refused('this event is not planned any more');
  return plans.map((p) => (meant(p) ? change(p) : p));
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
export const dropped = (plans: Plan[], { id }: Given): Plan[] => { changed(plans, id, (p) => p); return plans.filter((p) => p?.id !== id); };

/** As the page shows them: what comes next first, then those that rest or are over. */
export const shown = (plans: Plan[]): Planned[] => plans.filter(isPlan).map((p): Planned => {
  const next = nextOf(p);
  return { id: p.id, title: p.title, words: p.words, when: p.when, whenWords: whenWords(p.when), ...(next === undefined ? {} : { next }), paused: !!p.paused, ...(p.last ? { last: p.last } : {}) };
}).sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity) || 0);

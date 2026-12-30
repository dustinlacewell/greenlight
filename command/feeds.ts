/**
 * The files of the feeds (docs/formats/feed.md): one `room/feed.jsonl` for each piece, and for each maker a page of what
 * they were told, in the cache.
 */
import { eventLine, events as eventsIn, nextId, type Event, type Placed } from '../core/formats/feed.ts';
import { isGroup, jsonOf, jsonText } from '../core/formats/json.ts';
import { byName, LETTER } from '../core/formats/text.ts';
import { secondsText } from '../core/formats/times.ts';
import { at, feedOf, feeds, page, toldOf } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { due, isNamed, sleeping } from '../core/rules/told.ts';
import { appendLine } from '../core/store/append.ts';
import { held } from '../core/store/lock.ts';
import { readPage } from '../core/store/page.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';

type At = Pick<Desk, 'production' | 'now'>;
/** What the page of one maker holds. `follows`: places. `names`: departments of theirs. `told`: ids, and when, in seconds. */
export interface Marks {
  follows: string[]; names: string[]; told: Record<string, number>; opened: string[];
  /** when the rest was told last, in seconds */
  together_at: number;
  asleep?: { since?: string; place?: string; waits?: string };
}
const fresh = (): Marks => ({ follows: [], names: [], told: {}, opened: [], together_at: 0 });
const marksIn = (text: string): Marks => ({ ...fresh(), ...JSON.parse(text || '{}') as Partial<Marks> });

/** the whole of it: a name is part of the name of a file */
const NAME = new RegExp(`^[${LETTER}-]+$`, 'u');
const PATIENCE = 5000;
const inSeconds = (d: Date): number => Math.floor(d.getTime() / 1000);

/** Everything that happened on every piece, oldest first. */
export const events = ({ production }: Pick<At, 'production'>): Placed[] =>
  feeds(production).flatMap(({ place, page: name }) => eventsIn(page(production, name)).map((e): Placed => ({ ...e, place }))).sort((a, b) => byName(a.when, b.when));

export function marksOf({ production }: Pick<At, 'production'>, me: string): Marks {
  const kept = jsonOf(page(production, toldOf(production, me)));
  return { ...fresh(), ...(isGroup(kept) ? kept : {}) };
}

/** The marks of one maker, for one program at a time; written back at the end where they changed. */
export async function changing<T>({ production }: At, me: string, change: (kept: Marks) => T, patience = PATIENCE): Promise<T> {
  if (!NAME.test(me)) throw new Refused(`Not a name: ${me}`);
  const home = at(production, toldOf(production, me));
  return held(home, () => {
    const kept = readPage(home, marksIn); // a broken page is not written over
    const before = JSON.stringify(kept);
    const out = change(kept);
    if (JSON.stringify(kept) !== before) writeWhole(home, jsonText(kept, { indent: 1, ascii: true }));
    return out;
  }, { patience });
}

/** What the director's program handed to this maker between its steps, and when it woke it last (docs/formats/news.md). */
function handed({ production }: At, me: string): { told: string[]; woke: string } {
  const given = jsonOf(page(production, `${production.pages.own}/news/${me}.json`));
  if (!isGroup(given)) return { told: [], woke: '' };
  return { told: Array.isArray(given.told) ? given.told.map(String) : [], woke: String(given.woke ?? '') };
}

/** What this maker waits for while it sleeps; nothing where it does not. */
export const asleep = (desk: At, who: string): string | undefined =>
  (NAME.test(who) ? sleeping(marksOf(desk, who).asleep, handed(desk, who).woke, desk.now()) : undefined);

const startToFollow = (kept: Marks, place: string): void => { if (!kept.follows.includes(place)) kept.follows.push(place); };

export const sleep = (desk: At, me: string, place: string, waits: string): Promise<void> => changing(desk, me, (kept) => {
  startToFollow(kept, place);
  kept.asleep = { since: secondsText(desk.now()), place, waits };
});

/** One at a time for each maker, so that no name of an event is given twice. */
export const add = (desk: At, place: string, said: Omit<Event, 'id' | 'when'>, follows = false): Promise<Event> => changing(desk, said.who, (kept) => {
  const event = { ...said, id: nextId(events(desk).map((e) => e.id), said.who), when: secondsText(desk.now()) };
  appendLine(at(desk.production, feedOf(desk.production, place)), eventLine(event));
  delete kept.asleep; // who speaks does not sleep
  if (follows) startToFollow(kept, place);
  return event;
});

/** The lines that are due now. They count as told before anybody prints them: rather one lost than each one again and again. */
export async function handOver(desk: At, me: string, { posted = false, patience = PATIENCE } = {}): Promise<string[]> {
  const all = events(desk);
  if (!all.length) return [];
  return changing(desk, me, (kept) => {
    const now = inSeconds(desk.now());
    const told = new Set([...Object.keys(kept.told), ...handed(desk, me).told]);
    const found = due(all, { me, names: kept.names, follows: kept.follows, told, togetherAt: kept.together_at, now, posted });
    for (const id of found.ids) kept.told[id] = now;
    kept.together_at = found.togetherAt;
    return found.lines;
  }, patience);
}

/** What a department was called for elsewhere before this maker came is not theirs any more. */
export const follow = (desk: At, me: string, place: string, departments: readonly string[] = []): Promise<void> => changing(desk, me, (kept) => {
  startToFollow(kept, place);
  const added = departments.filter((d) => !kept.names.includes(d));
  kept.names = [...new Set([...kept.names, ...added])].sort(byName);
  const old = events(desk).filter((e) => e.place !== place && isNamed(e.words, added) && !isNamed(e.words, [me]));
  kept.told = { ...Object.fromEntries(old.map((e) => [e.id, inSeconds(desk.now())])), ...kept.told };
});

export const leave = (desk: At, me: string, place: string): Promise<void> => changing(desk, me, (kept) => { kept.follows = kept.follows.filter((p) => p !== place); });

/**
 * What waits for the maker of this shell (GREENLIGHT_ME), beneath the answer of any command. It is said beside the
 * answer, so that it stays out of files and pipes. It never fails: a fault here must not stop a command somebody is using.
 */
export async function tellWhatWaits(desk: Desk): Promise<void> {
  const me = (desk.env['GREENLIGHT_ME'] ?? '').trim();
  if (!me) return;
  const lines = await handOver(desk, me, { patience: 50 }).catch(() => []);
  if (lines.length) desk.warn([`\n--- ${me}, this waits for you. Open one: greenlight feed open ${me} ID`, ...lines].join('\n'));
}

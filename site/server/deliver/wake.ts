/** Who is called in, prepared, started or woken now, and why. Everything it knows is handed in. Pure. */
import type { Marks, Why } from '../../../core/formats/deliverable.ts';
import { PATRON } from '../../../core/formats/feed.ts';
import { isBroken, isGone, type One, type Stand } from '../../../core/rules/deliverable.ts';
import { callsMe, isOwn, leads, type Happening, type Me } from './happenings.ts';

/** In ms. `quiet`: so long nothing was said before the rest is handed over together. `most`: so long it waits in a room that is never quiet. `wakes`: so many without a word of the owner. */
export interface Rules { quiet: number; most: number; wakes: number }
export const RULES: Rules = { quiet: 90_000, most: 15 * 60_000, wakes: 40 };
/** While too much of the plan is used, "together" waits longer. */
export const slower = (rules: Rules): Rules => ({ ...rules, quiet: rules.quiet * 6, most: rules.most * 4 });

/** After so many failures in a row it is tried again so much later. */
const AGAIN = [0, 60_000, 5 * 60_000, 15 * 60_000];
/** The same where its program was ended: a program that falls takes everybody with it, and falls again. The first seconds let what it still ran come to its end. */
const CUT = [0, 5_000, 60_000, 5 * 60_000];

export interface Room {
  /** what went on since this one was last handed something */
  since(one: One): { all: Happening[]; to: Marks };
  /** when something was last said */
  last: number;
  /** since when something waits for this one */
  waits(one: One): number;
  /** an agent of this department from the round before still works there */
  busy(department: string): boolean;
  /** departments that aren't there and were called by name */
  calls: { department: string; by: string }[];
}
export type Act =
  | { do: 'join'; department: string; by: string }
  | { do: 'prepare'; one: One }
  | { do: 'start'; one: One; why: Why; fresh: boolean; news: Happening[]; to: Marks }
  | { do: 'limit' };

/**
 * Why the one who sleeps would wake, or nothing. The owner and the director reach everybody at once, unless they speak to
 * somebody: then it is that one at once, and the others with the rest.
 */
export function whyWake(news: Happening[], me: Me, crew: readonly Me[]): { why: Why; now: boolean } | undefined {
  if (!news.length) return undefined;
  const mine = news.filter((h) => callsMe(h, me) || (leads(h) && !crew.some((other) => callsMe(h, other))));
  const why = (all: Happening[], other: Why): Why => (all.some((h) => h.who === PATRON) ? 'patron' : all.some(leads) ? 'lead' : other);
  return mine.length ? { why: why(mine, 'called'), now: true } : { why: why(news, 'news'), now: false };
}

/** Behind where its last turn broke off. */
const later = (news: Happening[], { tried }: One): Happening[] => news.filter(({ end }) => !tried || (end.talk ?? 0) > tried.talk || (end.feed ?? 0) > tried.feed);
const againAt = ({ how, until = 0, ended = 0, broke, cuts }: One): number => (how === 'moved' ? 0 : Math.max(until, ended + Math.max(AGAIN[broke] ?? 0, CUT[cuts] ?? 0)));

export function next(stand: Stand, room: Room, now: number, rules: Rules): Act[] {
  if (stand.state !== 'open') return [];
  const acts: Act[] = [];
  let wakes = stand.wakes;
  /** Only the owner's word goes past the limit. */
  const may = (why: Why): boolean => {
    if (why === 'patron') return true;
    if (wakes < rules.wakes) { wakes += 1; return true; }
    if (!stand.limited && !acts.some((a) => a.do === 'limit')) acts.push({ do: 'limit' });
    return false;
  };
  for (const { department, by } of room.calls) if (may(by === PATRON ? 'patron' : 'called')) acts.push({ do: 'join', department, by });

  // Who is being called in is spoken to already.
  const here: Me[] = [...stand.crew, ...room.calls.map(({ department }) => ({ department, job: department }))];
  const bare = stand.crew.filter((one) => one.briefing === undefined);
  acts.push(...bare.map((one): Act => ({ do: 'prepare', one })));
  // Those who were called together begin together; nobody waits for one who came later.
  if (bare.some((one) => !one.calledBy)) return acts;

  for (const one of stand.crew) {
    if (one.runs || bare.includes(one) || room.busy(one.department)) continue;
    const { all, to } = room.since(one);
    const news = all.filter((h) => !isOwn(h, one));
    const start = (why: Why, fresh = !one.session) => acts.push({ do: 'start', one, why, fresh, news, to });
    if (!one.ended) { start('ordered', true); continue; }
    if (isGone(one)) {
      const anew = whyWake(later(news, one), one, here);
      if (anew?.now && may(anew.why)) start(anew.why, !one.session || one.broke > 1);
    } else if (isBroken(one)) {
      if (now >= againAt(one)) start('again', !one.session || one.broke > 1);
    } else {
      const woken = whyWake(news, one, here);
      if (woken && (woken.now || now - room.last >= rules.quiet || now - room.waits(one) >= rules.most)) { if (may(woken.why)) start(woken.why); }
      else if (one.stopped) start('goes on');
    }
  }
  return acts;
}

/** Who is prepared, started or woken now, and why. Everything it knows is handed in. Pure. */
import type { Marks, Why } from '../../../core/formats/deliverable.ts';
import { MOST_BROKEN, type One, type Stand } from '../../../core/rules/deliverable.ts';
import { callsMe, isOwn, leads, type Happening, type Me } from './happenings.ts';

/** In ms. `quiet`: so long nothing was said before the rest is handed over together. `most`: so long it waits in a room that is never quiet. `wakes`: so many without a word of the owner or the director. */
export interface Rules { quiet: number; most: number; wakes: number }
export const RULES: Rules = { quiet: 90_000, most: 15 * 60_000, wakes: 40 };
/** While too much of the plan is used, "together" waits longer. */
export const slower = (rules: Rules): Rules => ({ ...rules, quiet: rules.quiet * 6, most: rules.most * 4 });

/** After so many failures in a row it is tried again so much later. */
const AGAIN = [0, 60_000, 5 * 60_000, 15 * 60_000];

export interface Room {
  /** what went on since this one was last handed something */
  since(one: One): { all: Happening[]; to: Marks };
  /** when something was last said */
  last: number;
  /** since when something waits for this one */
  waits(one: One): number;
}
export type Act =
  | { do: 'prepare'; one: One }
  | { do: 'start'; one: One; why: Why; fresh: boolean; news: Happening[]; to: Marks }
  | { do: 'limit' };

/**
 * Why the one who sleeps would wake, or nothing. The owner and the director reach everybody at once, unless they speak to
 * somebody: then it is that one at once, and the others with the rest.
 */
export function whyWake(news: Happening[], me: Me, crew: readonly Me[]): { why: Why; now: boolean } | undefined {
  if (!news.length) return undefined;
  const mine = news.filter((h) => callsMe(h, me));
  const forAll = news.some((h) => leads(h) && !crew.some((other) => callsMe(h, other)));
  if (forAll || mine.some(leads)) return { why: 'lead', now: true };
  if (mine.length) return { why: 'called', now: true };
  return { why: news.some(leads) ? 'lead' : 'news', now: false };
}

export function next(stand: Stand, room: Room, now: number, rules: Rules): Act[] {
  if (stand.state !== 'open') return [];
  const bare = stand.crew.filter((one) => !one.briefing);
  if (bare.length) return bare.map((one) => ({ do: 'prepare', one }));
  const acts: Act[] = [];
  let wakes = stand.wakes;
  for (const one of stand.crew) {
    if (one.runs) continue;
    const { all, to } = room.since(one);
    const news = all.filter((h) => !isOwn(h, one));
    if (!one.ended) { acts.push({ do: 'start', one, why: 'ordered', fresh: true, news, to }); continue; }
    const woken = whyWake(news, one, stand.crew);
    if (one.broke) {
      const fresh = !one.session || one.broke > 1;
      const again = one.broke < MOST_BROKEN && now >= Math.max(one.until ?? 0, one.how === 'cut' ? 0 : one.ended + AGAIN[one.broke]);
      if (again || (one.broke >= MOST_BROKEN && woken?.now)) acts.push({ do: 'start', one, why: 'again', fresh, news, to });
      continue;
    }
    if (!woken || !(woken.now || now - room.last >= rules.quiet || now - room.waits(one) >= rules.most)) continue;
    if (woken.why !== 'lead' && wakes >= rules.wakes) { if (!stand.limited && !acts.some((a) => a.do === 'limit')) acts.push({ do: 'limit' }); continue; }
    if (woken.why !== 'lead') wakes += 1;
    acts.push({ do: 'start', one, why: woken.why, fresh: !one.session, news, to });
  }
  return acts;
}

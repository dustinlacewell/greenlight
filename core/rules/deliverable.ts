/** How a place stands that a crew was called to, told from its events alone: a program that is started again knows all of it. Pure. */
import { PATRON } from '../formats/feed.ts';
import type { Event, How, Marks, Why } from '../formats/deliverable.ts';

/** What one of a room, or all of them, used up. `turns`: how often it was started; `unknown`: turns cut off so hard that nobody counted them. */
export interface Cost { turns: number; wakes: number; read: number; written: number; unknown: number }
export interface One {
  department: string;
  job: string;
  /** the page it was prepared with */
  briefing?: string;
  session?: string;
  /** what it was handed for good: it rested after it */
  heard: Marks;
  /** at work since then; `to` is handed for good once this ends well */
  runs?: { since: number; why: Why; to: Marks };
  /** when it last ended */
  ended?: number;
  how?: How;
  /** so often it broke off since it last ended well, and so often its program was ended beneath it */
  broke: number;
  cuts: number;
  /** a pause stopped it in the middle */
  stopped?: boolean;
  /** where the last turn stood that broke off: only what was said later calls one who was given up */
  tried?: Marks;
  /** it wasn't there from the beginning: who called it in */
  calledBy?: string;
  until?: number;
  /** what it had read before its first step */
  first: number;
  cost: Cost;
}
export interface Stand {
  state: 'none' | 'open' | 'paused' | 'finished';
  /** the how-manieth call to this place */
  round: number;
  by: string;
  words: string;
  since: number;
  /** where the room stood when they were called */
  from: Marks;
  paused?: { by: string; why: string };
  crew: One[];
  pauses: number;
  /** since the owner last spoke, or the director let it go on */
  wakes: number;
  limited: boolean;
  /** the feeds of the places made for this one, and how far each was brought here */
  linked: Map<string, number>;
  /** what the rounds before this one used up */
  earlier: Cost;
  madeFor?: string;
}

/** The hour of an event: local time, as every page has it. */
export const timeOf = (e: Pick<Event, 'at'>): number => Date.parse(e.at) || 0;
/** Where nobody could be started any more, the director was told, and only a call tries it again. */
export const MOST_BROKEN = 4;
export const isGone = (one: Pick<One, 'broke' | 'cuts'>): boolean => one.broke >= MOST_BROKEN || one.cuts >= MOST_BROKEN;
/** It broke off, however that came. */
export const isBroken = (one: Pick<One, 'broke' | 'cuts' | 'how'>): boolean => one.broke > 0 || one.cuts > 0 || one.how === 'moved';

const NOTHING: Cost = { turns: 0, wakes: 0, read: 0, written: 0, unknown: 0 };
export const costOf = (all: readonly Cost[]): Cost =>
  all.reduce((sum, c) => ({ turns: sum.turns + c.turns, wakes: sum.wakes + c.wakes, read: sum.read + c.read, written: sum.written + c.written, unknown: sum.unknown + c.unknown }), NOTHING);
const comes = (department: string, job: string, heard: Marks): One => ({ department, job, heard, broke: 0, cuts: 0, first: 0, cost: NOTHING });
const WAKES: readonly (Why | undefined)[] = ['patron', 'lead', 'called', 'news'];

const none = (): Stand => ({ state: 'none', round: 0, by: '', words: '', since: 0, from: { talk: 0, feed: 0 }, crew: [], pauses: 0, wakes: 0, limited: false, linked: new Map(), earlier: NOTHING });

function woken(s: Stand, why: Why | undefined): void {
  if (why === 'patron') { s.wakes = 0; s.limited = false; } else if (why === 'lead' || why === 'called' || why === 'news') s.wakes += 1;
}

function ofOne(s: Stand, one: One, e: Event): void {
  const uses = (more: Partial<Cost>) => { one.cost = costOf([one.cost, { ...NOTHING, ...more }]); };
  if (e.is === 'briefed') { one.briefing = e.file; uses({ read: e.read ?? 0, written: e.written ?? 0 }); }
  else if (e.is === 'session') one.session = e.session;
  else if (e.is === 'starts') {
    if (e.fresh) one.session = undefined;
    one.stopped = undefined;
    one.runs = { since: timeOf(e), why: e.why, to: e.to };
    uses({ turns: 1, wakes: WAKES.includes(e.why) ? 1 : 0 });
    woken(s, e.why);
  } else if (e.is === 'heard') {
    if (one.runs) one.runs = { ...one.runs, to: e.to }; else one.heard = e.to;
    if (e.why) uses({ wakes: 1 });
    woken(s, e.why);
  } else if (e.is === 'stopped') one.stopped = !e.over;
  else if (e.is === 'ends') {
    if (e.how === 'rests') { one.heard = one.runs?.to ?? one.heard; one.broke = 0; one.cuts = 0; }
    else if (e.how === 'cut') one.cuts += 1;
    else if (e.how === 'moved') { /* nobody's fault */ }
    else if (e.until) one.broke = Math.max(1, one.broke);
    else one.broke += 1;
    if (e.how !== 'rests') one.tried = one.runs?.to;
    if (e.lost) one.session = undefined;
    one.how = e.how;
    one.until = e.until;
    one.runs = undefined;
    one.ended = timeOf(e);
    one.first ||= e.tokens?.first ?? 0;
    uses(e.tokens ? { read: e.tokens.read, written: e.tokens.written } : { unknown: 1 });
  }
}

export function standOf(all: Event[]): Stand {
  const s = none();
  for (const e of all) {
    if (e.is === 'ordered') {
      const { linked, madeFor, round } = s;
      const earlier = costOf([s.earlier, ...s.crew.map((c) => c.cost)]);
      Object.assign(s, none(), { earlier, linked, madeFor, round: round + 1, state: 'open', paused: undefined, by: e.by, words: e.words, since: timeOf(e), from: e.from });
      s.crew = e.departments.map((department) => comes(department, e.jobs[department] ?? department, e.from));
    } else if (e.is === 'joins') {
      if (s.state === 'none' || s.crew.some((c) => c.department === e.department)) continue;
      s.crew.push({ ...comes(e.department, e.job, s.from), calledBy: e.by });
      if (e.by === PATRON) { s.wakes = 0; s.limited = false; } else s.wakes += 1;
    } else if (e.is === 'paused') { if (s.state === 'open') { s.state = 'paused'; s.pauses += 1; s.paused = { by: e.by, why: e.why }; } }
    else if (e.is === 'goes on') { if (s.state === 'paused') s.state = 'open'; s.paused = undefined; s.wakes = 0; s.limited = false; }
    else if (e.is === 'finished') { if (s.state !== 'none') { s.state = 'finished'; s.paused = undefined; } }
    else if (e.is === 'limit') s.limited = true;
    else if (e.is === 'linked') { if (!s.linked.has(e.place)) s.linked.set(e.place, e.from); }
    else if (e.is === 'made for') s.madeFor = e.place;
    else if (e.is === 'brought') s.linked.set(e.place, e.to);
    else { const one = s.crew.find((c) => c.job === e.job); if (one) ofOne(s, one, e); }
  }
  return s;
}

/** A name is never used twice: `taken` are those of all the work there ever was. */
export function jobAt(place: string, department: string, taken: ReadonlySet<string>): string {
  const name = `${place.split('/').at(-1)!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'room'}-${department}`;
  for (let n = 1; ; n++) { const one = n === 1 ? name : `${name}-${n}`; if (!taken.has(one)) return one; }
}
/** The jobs of all its rounds: one that never began stands on no other page. */
export const jobsOf = (all: Event[]): string[] => all.flatMap((e) => (e.is === 'ordered' ? Object.values(e.jobs) : e.is === 'joins' ? [e.job] : []));

/** In one word, as the page and the command say it. Only paused and finished are set by hand. */
export const inAWord = (s: Stand): 'nobody was called' | 'running' | 'quiet' | 'paused' | 'finished' => {
  if (s.state === 'none') return 'nobody was called';
  if (s.state !== 'open') return s.state;
  return s.crew.some((c) => c.runs || (isBroken(c) ? !isGone(c) : c.stopped || !c.ended)) ? 'running' : 'quiet';
};

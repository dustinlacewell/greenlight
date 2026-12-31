/** How a place stands that a crew was called to, told from its events alone: a program that is started again knows all of it. Pure. */
import type { Event, How, Marks, Tokens, Why } from '../formats/deliverable.ts';

export interface One {
  department: string;
  job: string;
  /** the page it was prepared with */
  briefing?: string;
  session?: string;
  /** what it was handed for good */
  heard: Marks;
  /** at work since then; `to` is handed for good once this ends well */
  runs?: { since: number; why: Why; to: Marks };
  /** when it last ended */
  ended?: number;
  how?: How;
  /** so often it broke off since it last ended well */
  broke: number;
  until?: number;
  tokens: Tokens;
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
  /** since the owner or the director last spoke */
  wakes: number;
  limited: boolean;
  /** the feeds of the places made for this one, and how far each was brought here */
  linked: Map<string, number>;
  madeFor?: string;
}

/** The hour of an event: local time, as every page has it. */
export const timeOf = (e: Pick<Event, 'at'>): number => Date.parse(e.at) || 0;
export const furthest = (a: Marks, b: Marks): Marks => ({ talk: Math.max(a.talk, b.talk), feed: Math.max(a.feed, b.feed) });

const none = (): Stand => ({ state: 'none', round: 0, by: '', words: '', since: 0, from: { talk: 0, feed: 0 }, crew: [], wakes: 0, limited: false, linked: new Map() });

function woken(s: Stand, why: Why | undefined): void {
  if (why === 'lead') { s.wakes = 0; s.limited = false; } else if (why === 'called' || why === 'news') s.wakes += 1;
}

function ofOne(s: Stand, one: One, e: Event): void {
  if (e.is === 'briefed') one.briefing = e.file;
  else if (e.is === 'session') one.session = e.session;
  else if (e.is === 'starts') {
    if (e.fresh) one.session = undefined;
    one.runs = { since: timeOf(e), why: e.why, to: furthest(one.heard, e.to) };
    woken(s, e.why);
  } else if (e.is === 'heard') {
    one.heard = furthest(one.runs?.to ?? one.heard, e.to);
    if (one.runs) one.runs = { ...one.runs, to: one.heard };
    woken(s, e.why);
  } else if (e.is === 'ends') {
    if (e.how === 'rests') { one.heard = one.runs?.to ?? one.heard; one.broke = 0; } else if (e.how === 'cut' || e.until) one.broke = Math.max(1, one.broke);
    else one.broke += 1;
    if (e.lost) one.session = undefined;
    one.how = e.how;
    one.until = e.until;
    one.runs = undefined;
    one.ended = timeOf(e);
    if (e.tokens) one.tokens = { first: one.tokens.first || e.tokens.first, read: one.tokens.read + e.tokens.read, written: one.tokens.written + e.tokens.written };
  }
}

export function standOf(all: Event[]): Stand {
  const s = none();
  for (const e of all) {
    if (e.is === 'ordered') {
      const { linked, madeFor, round } = s;
      Object.assign(s, none(), { linked, madeFor, round: round + 1, state: 'open', paused: undefined, by: e.by, words: e.words, since: timeOf(e), from: e.from });
      s.crew = e.departments.map((department) => ({ department, job: e.jobs[department] ?? department, heard: e.from, broke: 0, tokens: { first: 0, read: 0, written: 0 } }));
    } else if (e.is === 'paused') { if (s.state === 'open') { s.state = 'paused'; s.paused = { by: e.by, why: e.why }; } }
    else if (e.is === 'goes on') { if (s.state === 'paused') { s.state = 'open'; s.paused = undefined; s.wakes = 0; s.limited = false; } }
    else if (e.is === 'finished') { if (s.state !== 'none') { s.state = 'finished'; s.paused = undefined; } }
    else if (e.is === 'limit') s.limited = true;
    else if (e.is === 'linked') { if (!s.linked.has(e.place)) s.linked.set(e.place, 0); }
    else if (e.is === 'made for') s.madeFor = e.place;
    else if (e.is === 'brought') s.linked.set(e.place, e.to);
    else { const one = s.crew.find((c) => c.department === e.department); if (one) ofOne(s, one, e); }
  }
  return s;
}

/** Where nobody could be started any more, the director was told, and only a call by name tries it again. */
export const MOST_BROKEN = 4;
/** In one word, as the page and the command say it. Only paused and finished are set by hand. */
export const inAWord = (s: Stand): 'nobody was called' | 'running' | 'quiet' | 'paused' | 'finished' => {
  if (s.state === 'none') return 'nobody was called';
  if (s.state !== 'open') return s.state;
  return s.crew.some((c) => c.runs || (c.broke ? c.broke < MOST_BROKEN : !c.ended)) ? 'running' : 'quiet';
};

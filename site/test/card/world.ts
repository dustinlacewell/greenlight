/**
 * A small world round `step`: programs, their connections, a broker that may die, and the page on which the turn stands. `moves`
 * gives everything that can happen next. The programs behave as card/client/greenlight_card.py, card/keeper.ts and card/send.ts do.
 *
 *   still, behind   take their own turns; `behind` gives way to all. They may sit on a turn without a word (they load), wonder
 *                   whether to go on, step aside, let go, give up in the line
 *   command         sends one job, and waits for its end. It may be stopped at any moment
 *   k1, k2          the keepers that a broker starts for that job: the job runs as long as its keeper does. Two, because a second
 *                   broker may start one while the first is still on its way
 *   child           (only in the second world) was started by `still` inside its turn
 *
 * Any program may die at any step, also the broker, also between two things it has to do. A connection may break by itself.
 */
import type { Effect, Event, State, Told, Turn, Wish } from '../../../core/rules/turns.ts';

export type Step = (state: State, event: Event) => { state: State; effects: Effect[] };
export interface Tools { step: Step; unseen(s: State): { process: number }[]; EMPTY: State }

type Phase = 'idle' | 'asks' | 'has' | 'checks' | 'leaves' | 'coming' | 'watches' | 'finished';
/** `has` and `checks`: something of it may be on the card. `then`: it has stood aside for these, and asks again. */
interface Program { alive: boolean; phase: Phase; n: number; came: number; link?: number; wonders?: boolean; then?: string[]; inside?: string }
/** `up`: on the way to the broker. `down`: to the program. `shut`: the program has closed it. `cut`: the broker is gone. */
interface Link { p: number; up: Event[]; down: Told[]; shut: boolean; cut: boolean }
export interface World {
  programs: Program[]; links: Record<number, Link>; broker?: State;
  /** What stands on the disk. */ page?: Turn;
  begun: boolean; ended: boolean; clock: number; deaths: number;
}
/** `talks`: `still` wonders and gives up, too; else it only sits on its turn, like one that loads. `breaks`: connections break by themselves. `small`: each comes once,
 * reads at once what it is told (or dies),
 * and by a new connection only after the broker has seen the old one closed; one keeper at a time; the command goes once its job has begun; and a new broker does not
 * wait for those who stood in the line. `deaths`: at most so many, of programs and brokers together. */
export interface Cast { still: boolean; behind: boolean; command: boolean; child: boolean; talks: boolean; breaks: boolean; small: boolean; deaths?: number }
/** `good`: nobody dies, gives up or comes anew. `own`: the broker alone does it. */
/** `to`: the next world as a text, the same for equal worlds. */
export interface Move { name: string; to: string; good: boolean; own: boolean }

const NAMES = ['still', 'behind', 'command', 'k1', 'k2', 'child'];
const [STILL, BEHIND, COMMAND, K1, K2, CHILD] = [0, 1, 2, 3, 4, 5];
const isKeeper = (p: number) => p === K1 || p === K2;
const ticketOf = (p: number, n: number) => (isKeeper(p) || p === COMMAND ? 'job' : `${NAMES[p]}.${n}`);
/** The number of a new connection of this program. One that it has lost, and that the broker still sees, has the next number. */
const doorOf = (p: number) => 1000 + 10 * p;
const NEW = 9;
const LIMITS = { seats: 1, soft: 1, hard: 1 };

export function start(cast: Cast): World {
  const there = [cast.still, cast.behind, cast.command, false, false, false];
  return { programs: there.map((alive) => ({ alive, phase: 'idle', n: 0, came: 0 })), links: {}, page: undefined, begun: false, ended: false, clock: 0, deaths: 0 };
}

export const onTheCard = (p: Program): boolean => p.alive && (p.phase === 'has' || p.phase === 'checks');
export const nameOf = (p: number): string => NAMES[p];
export const ticket = (w: World, p: number): string => ticketOf(p, w.programs[p].n);

export function moves(w: World, { step, unseen, EMPTY }: Tools, cast: Cast): Move[] {
  const out: Move[] = [];
  const move = (name: string, kind: { good?: boolean; own?: boolean }, change: (n: World) => void) => {
    const to = copy(w);
    change(to);
    out.push({ name, to: tidy(to), good: kind.good ?? true, own: kind.own ?? false });
  };
  /** The broker hears something. It may die after each thing it does then. */
  const hears = (name: string, event: Event, before: (n: World) => void = () => {}, kind: { good?: boolean; own?: boolean } = { own: true }) => {
    for (let fuel = 1; ; fuel++) {
      const to = copy(w);
      before(to);
      const finished = hear(to, event, fuel, step, cast);
      if (!finished && !mayDie) continue;
      if (!finished) dies(to, cast);
      out.push({ name: finished ? name : `${name}; the broker dies after ${fuel === 1 ? 'the first thing' : `${fuel} things`} it does then`, to: tidy(to), good: finished && kind.good !== false, own: finished && kind.own !== false });
      if (finished) break;
    }
  };

  const mayDie = w.deaths < (cast.deaths ?? Infinity);
  const reads = w.programs.findIndex((p) => p.alive && p.link !== undefined && w.links[p.link].down.length);
  if (cast.small && reads >= 0) { act(w, reads, w.programs[reads], move, cast); return out; }
  const { broker } = w;
  if (!broker) {
    const turn = w.page, grace = cast.small ? 0 : turn || w.programs.some((p) => p.alive && p.phase === 'asks') ? 1 : 0;
    move('a broker begins', { own: true }, (n) => { n.broker = EMPTY; hear(n, { is: 'begins', at: 0, turn, seats: [], rooms: [], log: [], limits: LIMITS, grace }, Infinity, step, cast); });
  } else {
    if (mayDie) move('the broker dies', { good: false }, (n) => dies(n, cast));
    if (broker.until > 0) hears('the broker has waited long enough for old ones', { is: 'tick', at: 1 });
    for (const [id, link] of Object.entries(w.links)) {
      if (link.cut) continue;
      if (link.up.length) hears(`the broker hears from ${NAMES[link.p]}: ${link.up[0].is}`, { ...link.up[0], ...(link.up[0].is === 'sends' ? { begun: w.begun } : {}) } as Event, (n) => { n.links[+id].up.shift(); });
      else if (link.shut) hears(`the broker sees the connection of ${NAMES[link.p]} closed`, { is: 'closes', at: 0, door: +id }, (n) => { delete n.links[+id]; });
    }
    for (const { process } of unseen(broker)) if (!w.programs[process].alive) hears(`the broker finds ${NAMES[process]} dead`, { is: 'dead', at: 0, program: { process } });
    if (broker.turn?.is === 'starting') {
      const onItsWay = [K1, K2].some((k) => w.programs[k].alive && (w.programs[k].phase === 'coming' || w.programs[k].phase === 'asks'));
      hears('the broker has waited too long for the keeper', { is: 'late', at: 0, ticket: broker.turn.ticket }, undefined, { good: !onItsWay, own: !onItsWay });
    }
  }
  for (const [i, p] of w.programs.entries()) if (p.alive) act(w, i, p, move, cast);
  return out;
}

/** What one living program can do. */
function act(w: World, i: number, p: Program, move: (name: string, kind: { good?: boolean; own?: boolean }, change: (n: World) => void) => void, cast: Cast): void {
  const me = NAMES[i], link = p.link === undefined ? undefined : w.links[p.link], own = i === STILL || i === BEHIND || i === CHILD, quiet = i === STILL && !cast.talks;
  const mine = ticketOf(i, p.n), done: Event = { is: 'done', at: 0, door: p.link ?? 0, ticket: mine, end: 'done' };
  if (w.deaths < (cast.deaths ?? Infinity)) move(`${me} dies`, { good: false }, (n) => { died(n, cast); n.programs[i] = { alive: false, phase: 'idle', n: 0, came: 0 }; if (link) n.links[p.link!].shut = true; });
  if (cast.breaks && link && !link.cut) move(`the connection of ${me} breaks`, { good: false }, (n) => { Object.assign(n.links[p.link!], { up: [], down: [], shut: true }); Object.assign(n.programs[i], { link: undefined, wonders: undefined }); });
  if (link?.down.length) {
    const [told] = link.down;
    move(`${me} hears: ${JSON.stringify(told)}`, { own: true }, (n) => { n.links[p.link!].down.shift(); listen(n, i, told, cast); });
    return; // it reads before it goes on
  }
  if (!link && w.broker && p.phase !== 'finished' && !(p.phase === 'idle' && (i === COMMAND ? w.ended : false))) {
    const words = { idle: 'asks', asks: 'asks again', coming: 'comes', has: 'says: mine', checks: 'says: mine', leaves: 'says again that it is done', watches: 'asks for the job it sent', finished: '' }[p.phase];
    if (Object.values(w.links).filter((l) => l.p === i).length < (cast.small ? 1 : 2)) move(`${me} ${words}`, { good: p.phase !== 'idle' }, (n) => connect(n, i, doorOf(i)));
  }
  if (p.phase === 'asks' && own && link && !quiet && !cast.small) move(`${me} gives up`, { good: false }, (n) => { n.links[p.link!].up.push(done); n.programs[i].phase = 'leaves'; });
  if (p.phase !== 'has' || p.wonders) return;
  if (isKeeper(i)) move(`the job of ${me} ends`, {}, (n) => { n.ended = true; n.programs[i].phase = 'leaves'; if (link) n.links[p.link!].up.push(done); });
  if (!own || !link) return;
  move(`${me} lets go`, {}, (n) => { n.links[p.link!].up.push(done); n.programs[i].phase = 'leaves'; });
  if (!quiet) move(`${me} wonders whether to go on`, {}, (n) => { n.links[p.link!].up.push({ is: 'wonders', at: 0, door: p.link!, ticket: mine, after: 0 }); n.programs[i].wonders = true; });
  if (i === STILL && cast.child && isForgotten(w, CHILD)) {
    move('still starts a child inside its turn', { good: false }, (n) => { n.programs[CHILD] = { alive: true, phase: 'idle', n: 0, came: 0, inside: mine }; });
  }
}

/** A new connection, and the first word by it: what it says follows from where it stands. */
function connect(n: World, i: number, id: number): void {
  const p = n.programs[i];
  if (p.phase === 'idle') Object.assign(p, { phase: 'asks', n: NEW, came: ++n.clock, then: undefined });
  if (p.phase === 'coming') p.phase = 'asks';
  if (p.phase === 'has' && !isKeeper(i)) p.phase = 'checks';
  p.link = id;
  n.broker = { ...n.broker!, doors: { ...n.broker!.doors, [id]: { program: { process: i } } } };
  const name = ticketOf(i, p.n);
  const word: Event = p.phase === 'leaves' ? { is: 'done', at: 0, door: id, ticket: name, end: 'done' }
    : p.phase === 'checks' || isKeeper(i) ? { is: 'mine', at: 0, door: id, ticket: name }
    : i === COMMAND ? { is: 'sends', at: 0, door: id, wish: wish(i, p, []), warm: false, begun: false }
    : { is: 'asks', at: 0, door: id, wish: wish(i, p, p.then ?? []), inside: p.inside };
  n.links[id] = { p: i, up: [word], down: [], shut: false, cut: false };
}

const wish = (i: number, p: Program, gave: string[]): Wish => ({ ticket: ticketOf(i, p.n), who: '', what: '', behind: i === BEHIND, came: p.came, gave });

/** One word of the broker reaches a program. */
function listen(n: World, i: number, told: Told, cast: Cast): void {
  const p = n.programs[i], link = n.links[p.link!];
  const leave = (phase: Phase) => { Object.assign(p, { phase, link: undefined, then: undefined, wonders: undefined }); link.shut = true; };
  if ('turn' in told) {
    if (told.turn === 'yours' && (p.phase === 'asks' || p.phase === 'checks')) { p.phase = 'has'; p.then = undefined; if (isKeeper(i)) n.begun = true; }
    if (told.turn === 'no' && isKeeper(i)) { leave('idle'); p.alive = false; }
    else if (told.turn === 'no' && p.phase === 'checks') leave('idle');
    if (told.turn === 'over') leave('idle');
    if (told.turn === 'began') { if (cast.small) leave('finished'); else p.phase = 'watches'; }
    if (told.turn === 'ended' || told.turn === 'failed') leave('finished');
  } else if ('done' in told && p.phase === 'leaves') {
    if (isKeeper(i)) { leave('idle'); p.alive = false; }
    else if (!p.then) leave(cast.small ? 'finished' : 'idle');
    else {
      Object.assign(p, { phase: 'asks', n: NEW, came: ++n.clock });
      link.up.push({ is: 'asks', at: 0, door: p.link!, wish: wish(i, p, p.then), inside: undefined });
    }
  } else if ('ours' in told && p.wonders) {
    p.wonders = undefined;
    if (told.ours && !told.give.length) return;
    link.up.push({ is: 'done', at: 0, door: p.link!, ticket: ticketOf(i, p.n), end: 'done' });
    Object.assign(p, { phase: 'leaves', then: told.give });
  }
}

/** How many have died is only counted where that has an end. */
function died(n: World, cast: Cast): void { if (cast.deaths !== undefined) n.deaths++; }

function dies(n: World, cast: Cast): void {
  died(n, cast);
  n.broker = undefined;
  for (const link of Object.values(n.links)) Object.assign(link, { up: [], cut: true });
}

/** False: the broker has died, after so many things it did. */
function hear(n: World, event: Event, fuel: number, step: Step, cast: Cast): boolean {
  const events = [event];
  let left = fuel;
  while (events.length) {
    const { state, effects } = step(n.broker!, events.shift()!);
    n.broker = state;
    for (const [k, e] of effects.entries()) {
      if (e.do === 'tell' && !('turn' in e.told && e.told.turn === 'wait') && !n.links[e.door]?.shut) n.links[e.door]?.down.push(e.told);
      if (e.do === 'keep') n.page = e.turn;
      if (e.do === 'clear') n.page = undefined;
      if (e.do === 'take') { n.page = { ...e.turn, is: 'going' }; events.push({ is: 'taken', at: state.now, ticket: e.turn.ticket }); }
      if (e.do === 'start') { const k0 = (cast.small ? [K1] : [K1, K2]).find((i) => isForgotten(n, i)); if (k0) n.programs[k0] = { alive: true, phase: 'coming', n: 0, came: 0 }; }
      if (--left <= 0 && (k < effects.length - 1 || events.length)) return false;
    }
  }
  return true;
}

/** A dead one of which nobody knows any more. Only then we use its place again: a new program is never taken for an older one, for it began at another time. */
function isForgotten(w: World, i: number): boolean {
  const turns = [w.page, w.broker?.turn].flatMap((t) => (t ? [...t.programs, ...t.within.map((x) => x.program)] : []));
  return !w.programs[i].alive && !Object.values(w.links).some((l) => l.p === i) && !turns.some((p) => p.process === i);
}

function copy(w: World): World {
  return {
    ...w, programs: w.programs.map((p) => ({ ...p })), links: Object.fromEntries(Object.entries(w.links).map(([id, l]) => [id, { ...l, up: [...l.up], down: [...l.down] }])),
  };
}

/** Equal worlds look equal: clocks only count as an order, and nobody remembers what can't matter any more. */
export function tidy(w: World): string {
  const { broker } = w;
  const wishes = Object.values(w.links).flatMap((l) => l.up).flatMap((e) => ('wish' in e ? [e.wish] : []));
  const asked = new Set(w.programs.flatMap((p, i) => (p.alive && (p.phase === 'asks' || p.phase === 'leaves') ? [ticketOf(i, p.n)] : [])));
  const all = [...new Set([...(broker?.waiting ?? []).map((t) => t.came), ...wishes.map((t) => t.came), ...w.programs.filter((p) => p.alive && p.phase === 'asks').map((p) => p.came)])].sort((a, b) => a - b);
  const rank = new Map(all.map((came, i) => [came, i - all.length]));
  const place = <T extends { came: number; gave: string[] }>(t: T): T => ({ ...t, came: rank.get(t.came) ?? 0, gave: t.gave.filter((g) => asked.has(g)) });
  const turn = (t?: Turn): Turn | undefined => t && { ...t, came: 0, since: 0, gave: [], guess: 0, tries: t.is === 'starting' ? t.tries : undefined, found: undefined, within: [...t.within].sort((a, b) => (a.ticket < b.ticket ? -1 : 1)) };
  for (const l of Object.values(w.links)) l.up = l.up.map((e) => ('wish' in e ? { ...e, wish: place(e.wish) } : e));
  for (const p of w.programs) if (p.link !== undefined && w.links[p.link].cut && !w.links[p.link].down.length) { delete w.links[p.link]; [p.link, p.wonders] = [undefined, undefined]; } // it sees that its broker is gone
  for (const [id, l] of Object.entries(w.links)) if (l.shut) { l.down = []; if (l.cut) delete w.links[+id]; }
  for (const p of w.programs) { p.came = p.alive && p.phase === 'asks' ? rank.get(p.came)! : 0; p.then = p.then?.filter((g) => asked.has(g)); }
  w.clock = 0;
  const { door: _, watch: __, ...page } = turn(w.page) ?? ({} as Turn);
  w.page = w.page && { ...page, within: page.within.map((x) => ({ ...x, door: undefined })) };
  if (broker) {
    const waits = broker.until > broker.now;
    const { now: _n, limits: _l, seatless: _s, seats: _t, rooms: _r, log: _g, ...rest } = broker;
    w.broker = { ...rest, until: waits ? 1 : 0, waiting: broker.waiting.map((t) => ({ ...place(t), guess: 0 })).sort((a, b) => a.came - b.came), turn: turn(broker.turn) } as State;
  }
  return renamed(w);
}

/** What is the same in every state is left out of its text, and `read` puts it back. */
const DULL = { now: 0, limits: LIMITS, seatless: [], seats: [], rooms: [], log: [] };
export function read(text: string): World {
  const w = JSON.parse(text) as World;
  if (w.broker) Object.assign(w.broker, DULL);
  return w;
}
const NAMED = /"(still|behind|child)\.(\d)"/g, NUMBERED = /\b10\d\d\b/g;
/** The newest ticket and connection of each program always have the same name, so that the hundredth turn looks like the first. */
function renamed(w: World): string {
  const names = new Map<string, string>(), doors = new Map<string, string>();
  for (const [i, p] of w.programs.entries()) {
    names.set(`"${NAMES[i]}.${p.n}"`, `"${NAMES[i]}.0"`);
    const lost = Object.keys(w.links).filter((id) => w.links[+id].p === i && +id !== p.link);
    if (p.link !== undefined) doors.set(String(p.link), String(doorOf(i)));
    for (const [k, id] of lost.entries()) doors.set(id, String(doorOf(i) + 1 + k));
    p.n = 0;
  }
  const text = JSON.stringify(w), older: Record<string, number> = {}, isInOrder = [...doors].every(([old, id]) => old === id);
  if (isInOrder && !/\.[1-9]"/.test(text)) return text;
  const next = text.replace(NAMED, (whole, who: string) => {
    if (!names.has(whole)) names.set(whole, `"${who}.${(older[who] = (older[who] ?? 0) + 1)}"`);
    return names.get(whole)!;
  }).replace(NUMBERED, (id) => doors.get(id) ?? id);
  return isInOrder ? next : JSON.stringify(JSON.parse(next)); // the connections in their order
}

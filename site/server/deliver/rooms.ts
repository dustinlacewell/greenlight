/**
 * The rooms of a production: looks at every place a crew was called to, prepares, starts and wakes its agents, and hands
 * the talk to those at work. What it decides stands in wake.ts; what it does is written down first, so another one can go on where this one was ended.
 */
import type { Event } from '../../../core/formats/deliverable.ts';
import { events as feedEvents, KINDS, PATRON } from '../../../core/formats/feed.ts';
import { jobAt, standOf, type One, type Stand } from '../../../core/rules/deliverable.ts';
import type { Agent, Heard, RunAgent } from './agent.ts';
import type { RoomsDisk } from './disk.ts';
import { calledIn, happened, isOwn, type Me } from './happenings.ts';
import { firstWords, goesOnWords, meanwhile, stopWords, wakeWords } from './words.ts';
import { next, RULES, whyWake, type Act, type Room, type Rules } from './wake.ts';

export type Bare<E> = E extends Event ? Omit<E, 'at'> : never;
export interface Prepared { file: string; read?: number; written?: number; failed?: string }
export interface Parts {
  disk: RoomsDisk;
  run: RunAgent;
  prepare(order: { place: string; words: string; department: string; job: string }): Promise<Prepared>;
  folder: string;
  now?(): number;
  rules?(): Rules;
  /** what is to be known about the pace of the plan; nothing while it holds */
  pace?(): string | undefined;
  /** so long without any sign one at work is taken for dead, in ms */
  silent?: number;
}
/** `told`: the pause or the end it was told of. */
interface Live extends Me { place: string; agent?: Agent; waits: boolean; sign: number; told: string; paced: number; over?: boolean }

const NO_TOKENS = { first: 0, read: 0, written: 0 };
/** After a briefing that couldn't be written it is tried again so much later; after the last of these it goes without one. */
const PREPARE_AGAIN = [10_000, 60_000];
/** So often one at work is told again that the plan is used too fast. */
const PACE_AGAIN = 15 * 60_000;
const stopOf = (stand: Stand): string => (stand.state === 'paused' ? `paused ${stand.pauses}` : stand.state === 'finished' ? 'finished' : '');

export function rooms({ disk, run, prepare, folder, now = Date.now, rules = () => RULES, pace = () => undefined, silent = 60 * 60_000 }: Parts) {
  const live = new Map<string, Live>();
  const preparing = new Set<string>();
  const failures = new Map<string, { times: number; until: number }>();
  const waitsSince = new Map<string, number>();
  const keyOf = (place: string, job: string) => `${place} ${job}`;
  const standing = (place: string) => standOf(disk.events(place));
  const note = (place: string, e: Bare<Event>) => disk.note(place, e);
  const at = (place: string): Live[] => [...live.values()].filter((it) => it.place === place);

  /** What went on that this one was not handed yet. While it is at work, what it began with counts as handed. */
  const since = (place: string, one: One) => {
    const { all, to } = happened(disk.pages(place), one.runs?.to ?? one.heard);
    return { all: all.filter((h) => !isOwn(h, one)), to };
  };
  const oneOf = (stand: Stand, job: string) => stand.crew.find((c) => c.job === job);

  /** A pause, its end, or that all is finished: each is told once. */
  function stopFor(stand: Stand, it: Live): string | undefined {
    const { place, department, job } = it;
    // Its round is over, and another one may have begun meanwhile.
    const mine = !!oneOf(stand, job);
    const stop = mine ? stopOf(stand) : 'finished';
    if (stop === it.told) return undefined;
    const before = it.told;
    it.told = stop;
    if (mine && stop !== 'finished') note(place, { is: 'stopped', department, job, ...(stop ? {} : { over: true }) });
    return stop ? stopWords(place, mine ? stand : { ...stand, state: 'finished' }) : before && goesOnWords(place);
  }
  function paceFor(it: Live): string | undefined {
    if (now() - it.paced < PACE_AGAIN) return undefined;
    const words = pace();
    if (words) it.paced = now();
    return words;
  }

  /** After a step: what the others said meanwhile, once each. */
  function between(it: Live): string | undefined {
    if (it.over) return undefined;
    const { place, department, job } = it;
    const stand = standing(place), one = oneOf(stand, job);
    let said = '';
    if (one) {
      const { all, to } = since(place, one);
      if (all.length) { note(place, { is: 'heard', department, job, to }); said = meanwhile(place, all); }
    }
    return [said, stopFor(stand, it), paceFor(it)].filter(Boolean).join('\n\n') || undefined;
  }

  function hear(it: Live, heard: Heard): void {
    if (it.over) return;
    const { place, department, job } = it;
    it.sign = now();
    it.waits = heard.is === 'waits';
    if (heard.is === 'session') { if (oneOf(standing(place), job)?.session !== heard.id) note(place, { is: 'session', department, job, session: heard.id }); }
    if (heard.is !== 'ends') return;
    it.over = true;
    live.delete(keyOf(place, job));
    const { is, ...end } = heard;
    note(place, { is, department, job, ...end });
  }
  /** Ended from this side. */
  function end(it: Live, how: 'broke' | 'rests' | 'moved', trouble?: string): void {
    const tokens = it.agent?.end();
    it.over = true;
    live.delete(keyOf(it.place, it.job));
    note(it.place, { is: 'ends', department: it.department, job: it.job, how, ...(tokens ? { tokens } : {}), ...(trouble ? { trouble } : {}) });
  }

  async function start(place: string, stand: Stand, { one, why, fresh, news, to }: Extract<Act, { do: 'start' }>): Promise<void> {
    const { department, job } = one;
    const words = fresh
      ? firstWords({ place, room: disk.roomOf(place), stand, one, briefing: one.briefing ? disk.briefing(one.briefing) : '', news, others: disk.departments() })
      : wakeWords({ place, why, news, one });
    note(place, { is: 'starts', department, job, why, to, ...(fresh ? { fresh } : {}) });
    const it: Live = { place, department, job, waits: false, sign: now(), told: '', paced: -Infinity };
    live.set(keyOf(place, job), it);
    waitsSince.delete(keyOf(place, job));
    try {
      it.agent = await run({ folder, place, department, job, words: [words, paceFor(it)].filter(Boolean).join('\n\n'), ...(!fresh && one.session ? { resume: one.session } : {}), between: () => between(it) }, (heard) => hear(it, heard));
      if (it.over) it.agent.end();
    } catch (e) {
      hear(it, { is: 'ends', how: 'broke', trouble: (e as Error).message.slice(0, 300), words: '', tokens: NO_TOKENS });
    }
  }

  function getReady(place: string, stand: Stand, { department, job }: One): void {
    const key = keyOf(place, job);
    const failed = failures.get(key) ?? { times: 0, until: 0 };
    if (preparing.has(key) || now() < failed.until) return;
    preparing.add(key);
    prepare({ place, words: stand.words, department, job })
      .then((done) => note(place, { is: 'briefed', department, job, ...done }))
      .catch((e: Error) => {
        console.error(`the briefing of ${department} for ${place}:`, e.message);
        const wait = PREPARE_AGAIN[failed.times];
        failures.set(key, { times: failed.times + 1, until: now() + (wait ?? PREPARE_AGAIN.at(-1)!) });
        if (wait === undefined) note(place, { is: 'briefed', department, job, file: '', failed: e.message.slice(0, 300) });
      })
      .catch((e: Error) => console.error(`the log of ${place}:`, e.message))
      .finally(() => preparing.delete(key));
  }

  /** At work in the log, and not here: the program that had it was ended beneath it. */
  const buryTheDead = (place: string, stand: Stand) => {
    for (const { department, job, runs } of stand.crew) if (runs && !live.has(keyOf(place, job))) note(place, { is: 'ends', department, job, how: 'cut' });
  };
  function endTheSilent(place: string, stand: Stand): void {
    for (const it of at(place)) {
      if (!it.agent) continue;
      // Of a round that is over nobody waits for its program any more.
      if (it.waits) { if (!oneOf(stand, it.job)) end(it, 'rests'); } else if (now() - it.sign >= silent) end(it, 'broke', 'no sign of it for too long');
    }
  }

  /** Who lies still and only waits for a program of its own is told what matters without being started again. */
  function tellTheWaiting(place: string, stand: Stand): void {
    for (const it of at(place)) {
      const one = oneOf(stand, it.job);
      if (!it.waits || !it.agent || !one) continue;
      const stop = stopFor(stand, it);
      const { all, to } = stand.state === 'open' ? since(place, one) : { all: [], to: one.heard };
      const woken = whyWake(all, one, stand.crew);
      const wakes = woken?.now && (woken.why === 'patron' || stand.wakes < rules().wakes);
      const words = [stop, wakes ? wakeWords({ place, why: woken.why, news: all, one }) : ''].filter(Boolean).join('\n\n');
      if (!words || !it.agent.tell(words)) continue;
      it.waits = false; it.sign = now();
      if (wakes) note(place, { is: 'heard', department: it.department, job: it.job, to, why: woken.why });
    }
  }

  /** What was posted at a study, and what the owner wrote beneath it, is said in the room it was made for. */
  function bring(place: string, stand: Stand): void {
    for (const [study, from] of stand.linked) {
      const page = disk.pages(study).feed;
      const to = page.lastIndexOf(10) + 1;
      if (to <= from) continue;
      for (const e of feedEvents(page.subarray(from, to).toString('utf8'))) {
        if (e.what === 'post') disk.say(place, e.who, `At ${study} I posted ${KINDS[e.kind ?? ''] ?? 'something'}${e.file ? `: ${e.file}` : ''}. ${e.words} (${e.id})`);
        else if (e.what === 'comment' && e.who === PATRON) disk.say(place, PATRON, `${e.words} (written beneath a post at ${study})`);
      }
      note(place, { is: 'brought', place: study, to });
    }
  }

  function join(place: string, { department, by }: Extract<Act, { do: 'join' }>): void {
    note(place, { is: 'joins', department, job: jobAt(place, department, disk.jobs(place)), by });
  }
  const roomFor = (place: string, stand: Stand): Room => ({
    since: (one) => since(place, one),
    last: disk.lastSaid(place),
    waits(one) {
      const key = keyOf(place, one.job);
      if (!waitsSince.has(key)) waitsSince.set(key, now());
      return waitsSince.get(key)!;
    },
    busy: (department) => at(place).some((it) => it.department === department),
    calls: calledIn(happened(disk.pages(place), stand.from).all, disk.departments().filter((d) => !stand.crew.some((c) => c.department === d))),
  });

  function look(place: string, begins: boolean): void {
    let stand = standing(place);
    if (stand.state === 'none') return;
    buryTheDead(place, stand);
    endTheSilent(place, stand);
    if (stand.state === 'open') bring(place, stand);
    stand = standing(place);
    tellTheWaiting(place, stand);
    if (stand.state !== 'open' || !begins) return;
    stand = standing(place);
    for (const act of next(stand, roomFor(place, stand), now(), rules())) {
      if (act.do === 'join') join(place, act);
      else if (act.do === 'prepare') getReady(place, stand, act.one);
      else if (act.do === 'limit') note(place, { is: 'limit', wakes: stand.wakes });
      else start(place, stand, act).catch((e: Error) => console.error(`${act.one.department} in the room of ${place}:`, e.message));
    }
  }

  return {
    /** `begins`: false: those at work are looked after, and nobody is started. */
    look(begins = true): void {
      for (const place of disk.places()) {
        try { look(place, begins); } catch (e) { console.error(`the room of ${place}:`, (e as Error).message); }
      }
    },
    /** nobody works, and nothing is being prepared */
    idle: (): boolean => !live.size && !preparing.size,
    /** some crew is called together and not dismissed */
    open: (): boolean => disk.places().some((place) => standing(place).state === 'open'),
    /** Another program takes them over, and goes on with each at once. */
    leave(): void { for (const it of [...live.values()]) try { end(it, 'moved'); } catch (e) { console.error(`${it.department} in the room of ${it.place}:`, (e as Error).message); } },
  };
}
export type Rooms = ReturnType<typeof rooms>;

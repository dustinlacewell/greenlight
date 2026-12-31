/**
 * The rooms of a production: looks at every place a crew was called to, prepares, starts and wakes its agents, and hands
 * the talk to those at work. What it decides stands in wake.ts; what it does is written down first, so another one can go on where this one was ended.
 */
import type { Event } from '../../../core/formats/deliverable.ts';
import { events as feedEvents, KINDS } from '../../../core/formats/feed.ts';
import { standOf, type One, type Stand } from '../../../core/rules/deliverable.ts';
import type { Agent, Heard, RunAgent } from './agent.ts';
import type { RoomsDisk } from './disk.ts';
import { happened, isOwn } from './happenings.ts';
import { firstWords, meanwhile, stopWords, wakeWords } from './words.ts';
import { next, RULES, whyWake, type Act, type Rules } from './wake.ts';

export type Bare<E> = E extends Event ? Omit<E, 'at'> : never;
export interface Prepared { file: string; read?: number; written?: number; failed?: string }
export interface Parts {
  disk: RoomsDisk;
  run: RunAgent;
  /** Never fails: what went wrong stands in `failed`, and the page is there all the same. */
  prepare(order: { place: string; words: string; department: string; job: string }): Promise<Prepared>;
  folder: string;
  now?(): number;
  rules?(): Rules;
  /** so long without any sign one at work is taken for dead, in ms */
  silent?: number;
}
interface Live { agent?: Agent; waits: boolean; sign: number; /** it was told that the place is paused or finished */ stopped?: string; over?: boolean }

export function rooms({ disk, run, prepare, folder, now = Date.now, rules = () => RULES, silent = 60 * 60_000 }: Parts) {
  const live = new Map<string, Live>();
  const preparing = new Set<string>();
  const waitsSince = new Map<string, number>();
  const keyOf = (place: string, department: string) => `${place} ${department}`;
  const standing = (place: string) => standOf(disk.events(place));
  const note = (place: string, e: Bare<Event>) => disk.note(place, e);

  /** What went on that this one was not handed yet. While it is at work, what it began with counts as handed. */
  const since = (place: string, one: One) => {
    const { all, to } = happened(disk.pages(place), one.runs?.to ?? one.heard);
    return { all: all.filter((h) => !isOwn(h, one)), to };
  };
  const oneOf = (stand: Stand, department: string) => stand.crew.find((c) => c.department === department);

  /** After a step: what the others said meanwhile, once each. */
  function between(place: string, department: string, it: Live): string | undefined {
    const stand = standing(place), one = oneOf(stand, department);
    if (!one || it.over) return undefined;
    const { all, to } = since(place, one);
    if (all.length) note(place, { is: 'heard', department, to });
    const stop = it.stopped === stand.state ? undefined : stopWords(place, stand);
    it.stopped = stop ? stand.state : it.stopped;
    return [all.length ? meanwhile(place, all) : '', stop ?? ''].filter(Boolean).join('\n\n') || undefined;
  }

  function hear(place: string, department: string, it: Live, heard: Heard): void {
    if (it.over) return;
    it.sign = now();
    it.waits = heard.is === 'waits';
    if (heard.is === 'session') { if (oneOf(standing(place), department)?.session !== heard.id) note(place, { is: 'session', department, session: heard.id }); }
    if (heard.is !== 'ends') return;
    it.over = true;
    live.delete(keyOf(place, department));
    const { is, ...end } = heard;
    note(place, { is, department, ...end });
  }

  async function start(place: string, stand: Stand, { one, why, fresh, news, to }: Extract<Act, { do: 'start' }>): Promise<void> {
    const { department } = one;
    const it: Live = { waits: false, sign: now() };
    live.set(keyOf(place, department), it);
    waitsSince.delete(keyOf(place, department));
    const words = fresh ? firstWords({ place, room: disk.roomOf(place), stand, one, briefing: disk.briefing(one.briefing!), news }) : wakeWords(place, why, news);
    note(place, { is: 'starts', department, why, to, ...(fresh ? { fresh } : {}) });
    try {
      it.agent = await run({ folder, place, words, ...(!fresh && one.session ? { resume: one.session } : {}), between: () => between(place, department, it) }, (heard) => hear(place, department, it, heard));
    } catch (e) {
      hear(place, department, it, { is: 'ends', how: 'broke', trouble: (e as Error).message.slice(0, 300), words: '', tokens: { first: 0, read: 0, written: 0 } });
    }
  }

  function getReady(place: string, stand: Stand, { department, job }: One): void {
    const key = `${place} ${job}`;
    if (preparing.has(key)) return;
    preparing.add(key);
    void prepare({ place, words: stand.words, department, job })
      .then((done) => note(place, { is: 'briefed', department, ...done }))
      .catch((e: Error) => console.error(`the briefing of ${department} for ${place}:`, e.message))
      .finally(() => preparing.delete(key));
  }

  /** At work in the log, and not here: the program that had it was ended beneath it. */
  const buryTheDead = (place: string, stand: Stand) => {
    for (const { department, runs } of stand.crew) if (runs && !live.has(keyOf(place, department))) note(place, { is: 'ends', department, how: 'cut' });
  };
  function endTheSilent(place: string, stand: Stand): void {
    for (const { department } of stand.crew) {
      const it = live.get(keyOf(place, department));
      if (!it?.agent || it.waits || now() - it.sign < silent) continue;
      it.agent.end();
      hear(place, department, it, { is: 'ends', how: 'broke', trouble: 'no sign of it for too long', words: '', tokens: { first: 0, read: 0, written: 0 } });
    }
  }

  /** Who lies still and only waits for a program of its own is woken without being started again. */
  function wakeTheWaiting(place: string, stand: Stand): void {
    if (stand.state !== 'open') return;
    for (const one of stand.crew) {
      const it = live.get(keyOf(place, one.department));
      if (!it?.waits || !it.agent) continue;
      const { all, to } = since(place, one);
      const woken = whyWake(all, one, stand.crew);
      if (!woken?.now || (woken.why !== 'lead' && stand.wakes >= rules().wakes)) continue;
      if (it.agent.tell(wakeWords(place, woken.why, all))) { it.waits = false; it.sign = now(); note(place, { is: 'heard', department: one.department, to, why: woken.why }); }
    }
  }

  /** What was posted at a study is said in the room it was made for. */
  function bring(place: string, stand: Stand): void {
    for (const [study, from] of stand.linked) {
      const page = disk.pages(study).feed;
      const end = page.lastIndexOf(10) + 1;
      if (end <= from) continue;
      for (const e of feedEvents(page.subarray(from, end).toString('utf8'))) {
        if (e.what === 'post') disk.say(place, e.who, `At ${study} I posted ${KINDS[e.kind ?? ''] ?? 'something'}${e.file ? `: ${e.file}` : ''}. ${e.words} (${e.id})`);
      }
      note(place, { is: 'brought', place: study, to: end });
    }
  }

  function look(place: string): void {
    let stand = standing(place);
    if (stand.state === 'none') return;
    buryTheDead(place, stand);
    endTheSilent(place, stand);
    if (stand.state !== 'open') return;
    bring(place, stand);
    stand = standing(place);
    wakeTheWaiting(place, stand);
    const room = {
      since: (one: One) => since(place, one),
      last: disk.lastSaid(place),
      waits(one: One) {
        const key = keyOf(place, one.department);
        if (!waitsSince.has(key)) waitsSince.set(key, now());
        return waitsSince.get(key)!;
      },
    };
    for (const act of next(stand, room, now(), rules())) {
      if (act.do === 'prepare') getReady(place, stand, act.one);
      else if (act.do === 'limit') note(place, { is: 'limit', wakes: stand.wakes });
      else void start(place, stand, act);
    }
  }

  return {
    look(): void {
      for (const place of disk.places()) {
        try { look(place); } catch (e) { console.error(`the room of ${place}:`, (e as Error).message); }
      }
    },
    /** nobody works, and nothing is being prepared */
    idle: (): boolean => !live.size && !preparing.size,
    /** some crew is called together and not dismissed */
    open: (): boolean => disk.places().some((place) => standing(place).state === 'open'),
    end(): void { for (const it of live.values()) { it.over = true; it.agent?.end(); } },
  };
}
export type Rooms = ReturnType<typeof rooms>;

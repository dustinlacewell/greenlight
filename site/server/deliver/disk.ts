/** The pages of the rooms on this disk. Nothing is decided here. */
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { eventLine, events, type Event } from '../../../core/formats/deliverable.ts';
import { begun } from '../../../core/formats/begun.ts';
import { secondsText } from '../../../core/formats/times.ts';
import { crewNames, deliverableOf, deliverables, feedOf, talkOf, type Production } from '../../../core/production.ts';
import { jobsOf } from '../../../core/rules/deliverable.ts';
import { appendLine } from '../../../core/store/append.ts';
import { addTurn } from '../../../core/store/talk.ts';
import type { Pages } from './happenings.ts';
import type { Bare } from './rooms.ts';

export interface RoomsDisk {
  /** every place with a log, whether somebody is there or not */
  places(): string[];
  events(place: string): Event[];
  note(place: string, e: Bare<Event>): void;
  pages(place: string): Pages;
  /** when something was last said there, in epoch ms */
  lastSaid(place: string): number;
  say(place: string, who: string, words: string): void;
  /** the folder of the room, from the top */
  roomOf(place: string): string;
  briefing(file: string): string;
  /** who can be called at all */
  departments(): string[];
  /** the names of all jobs there ever were */
  jobs(place: string): ReadonlySet<string>;
}

const EMPTY = Buffer.alloc(0);
/** The folders of all areas are read again only so often. */
const AGAIN = 5000;

export function roomsDisk(p: Pick<Production, 'root' | 'paths' | 'pages' | 'craft'>, now: () => number = Date.now): RoomsDisk {
  const whole = (page: string): Buffer => { try { return readFileSync(join(p.root, page)); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return EMPTY; throw e; } };
  const written = (page: string): number => statSync(join(p.root, page), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  let known: { at: number; places: string[] } | undefined;
  return {
    places() {
      if (!known || now() - known.at >= AGAIN || now() < known.at) known = { at: now(), places: deliverables(p).map((d) => d.place) };
      return known.places;
    },
    events: (place) => events(whole(deliverableOf(p, place)).toString('utf8')),
    note: (place, e) => appendLine(join(p.root, deliverableOf(p, place)), eventLine({ at: secondsText(new Date(now())), ...e } as Event)),
    pages: (place) => ({ talk: whole(talkOf(p as Production, place)), feed: whole(feedOf(p, place)) }),
    lastSaid: (place) => Math.max(written(talkOf(p as Production, place)), written(feedOf(p, place))),
    say: (place, who, words) => addTurn(join(p.root, talkOf(p as Production, place)), new Date(now()), who, words),
    roomOf: (place) => dirname(talkOf(p as Production, place)),
    briefing: (file) => whole(file).toString('utf8').trim(),
    departments: () => crewNames(p as Production),
    jobs: (place) => new Set([...begun(whole(p.pages.begun).toString('utf8')).map((b) => b.job), ...jobsOf(events(whole(deliverableOf(p, place)).toString('utf8')))]),
  };
}

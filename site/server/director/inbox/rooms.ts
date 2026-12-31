/** What the director hears of the places a crew was called to: what is said to it there, that all is quiet, that somebody or something can't go on, and that somebody else ended it. Nothing else of the room fills its talk. */
import { openProduction } from '../../../../core/production.ts';
import { isBroken, isGone, standOf, timeOf, type Stand } from '../../../../core/rules/deliverable.ts';
import type { Event } from '../../../../core/formats/deliverable.ts';
import { QUIET } from '../../base/quiet.ts';
import { roomsDisk, type RoomsDisk } from '../../deliver/disk.ts';
import { happened, leads, names, type Pages } from '../../deliver/happenings.ts';
import type { Box } from './box.ts';
import { step, type Inbox, type Source, type Wake } from './inbox.ts';

/** So long after the last one ended and the last word: what they said last may wake somebody yet. */
const SETTLED = 3 * 60_000;

export interface Seen { place: string; events: Event[]; pages: Pages; last: number }
const idOf = (place: string, round: number, ...rest: (string | number)[]) => ['room', place, round, ...rest].join(':');
const site = (words: string) => `[The site: ${words} This is not from the patron.]`;

function saidToIt({ place, pages }: Seen, stand: Stand): Omit<Wake, 'at' | 'from'>[] {
  return happened(pages, stand.from).all.filter((h) => !leads(h) && names(h.words, ['director'])).map((h) => ({
    id: idOf(place, stand.round, 'said', h.end.talk !== undefined ? `t${h.end.talk}` : `f${h.end.feed}`),
    words: `${site(`${h.who} says to you in the room of ${place}:`)}\n${h.words}\n[Answer there, by name: greenlight room ${place} say director "${h.who}: ..."]`,
  }));
}

function howItStands({ place, last, events }: Seen, stand: Stand, now: number): Omit<Wake, 'at' | 'from'>[] {
  const { crew, round } = stand;
  const limits = events.filter((e) => e.is === 'limit').length;
  const gone = crew.filter((c) => !c.runs && isGone(c));
  const ended = Math.max(0, ...crew.map((c) => c.ended ?? 0));
  const still = crew.every((c) => !c.runs && c.ended && (isGone(c) || (!isBroken(c) && !c.stopped))) && now - ended >= SETTLED && now - last >= SETTLED;
  return [
    ...gone.map((c) => ({ id: idOf(place, round, 'gone', c.department, c.ended!), words: site(`${c.department} broke off again and again in the room of ${place}, and is not started any more until it is called there by name.`) })),
    ...(stand.limited ? [{ id: idOf(place, round, 'limit', limits), words: site(`in the room of ${place} they woke each other ${stand.wakes} times without a word of the patron, so nobody is woken any more. Read the end of the talk (greenlight room ${place} read). Is it worth more: greenlight deliver ${place} --go-on. If not, finish it: greenlight deliver ${place} --finish.`) }] : []),
    ...(still && !stand.limited ? [{ id: idOf(place, round, 'quiet', ended), words: site(`it is quiet in the room of ${place}: everybody sleeps, and nothing waits. Look at what stands there (greenlight room ${place} shown). Say there what is still wanted, that wakes them, or finish it: greenlight deliver ${place} --finish. If there is nothing to do now, write only ${QUIET}, which is not shown.`) }] : []),
  ];
}

export const roomWakes: Source<Seen[]> = (all, now) => all.flatMap((seen) => {
  const stand = standOf(seen.events);
  const ended = seen.events.findLast((e) => e.is === 'finished');
  const wakes = stand.state === 'open' ? [...saidToIt(seen, stand), ...howItStands(seen, stand, now)]
    : stand.state === 'finished' && ended?.is === 'finished' && ended.by !== 'director' && now - timeOf(ended) < 24 * 3600_000
      ? [{ id: idOf(seen.place, stand.round, 'finished'), words: site(`${ended.by} finished ${seen.place}.${ended.words ? ` Their words: ${ended.words}` : ''}`) }] : [];
  return wakes.map((w) => ({ ...w, from: 'crew' as const, at: now }));
});

/** Of a round that is over nothing comes again. */
export function goneRooms(inbox: Inbox, all: Seen[]): string[] {
  const live = all.flatMap(({ place, events }) => [idOf(place, standOf(events).round, '')]);
  return [...Object.keys(inbox.done), ...inbox.failed.map((f) => f.id)].filter((id) => id.startsWith('room:') && !live.some((l) => id.startsWith(l)));
}

const seenBy = (disk: RoomsDisk): Seen[] => disk.places().map((place) => ({ place, events: disk.events(place), pages: disk.pages(place), last: disk.lastSaid(place) }));
export async function roomsTurn(root: string, box: Box, now: number): Promise<void> {
  const all = seenBy(roomsDisk(openProduction(root, { config: process.env['GREENLIGHT_CONFIG'] })));
  const wakes = roomWakes(all, now);
  await box.change((inbox) => {
    // Quiet, and by now somebody works again: that needs no word.
    const over = inbox.items.filter((i) => i.id.startsWith('room:') && !wakes.some((w) => w.id === i.id)).map((i) => i.id);
    const came = step(step(inbox, { is: 'withdrawn', ids: over }), { is: 'came', wakes });
    return step(came, { is: 'forgot', ids: goneRooms(came, all) });
  });
}

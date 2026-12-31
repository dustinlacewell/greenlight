/** What one department says in the rooms: its own words, the newest first, each stretch of talk with who was there. Pure. */
import { dayOf } from '../../../shared/history.ts';
import type { Saying } from '../../departments/shapes.ts';
import { plainly } from '../chat.ts';
import type { Departments } from './departments.ts';
import { roomKey, sentence, stretches, withoutNames } from './rooms.ts';
import type { Room } from './rows.ts';
import { cap } from './words-of-row.ts';

/** So many of its messages are told of one stretch, and so much of each. */
const TOLD = 3;
const LONG = 260;
/** "Yes." tells nobody what the talk is about. */
const SAYS = 5;

export function sayingsOf(rooms: Room[], id: string, depts: Departments): Saying[] {
  return rooms.flatMap((room) => stretches(room.said).flatMap((some): Saying[] => {
    const own = some.flatMap((s, at) => (depts.ofWho(s.who).includes(id) ? [{ at, ts: s.ts, text: sentence(withoutNames(plainly(s.text), depts.voices), LONG) }] : []));
    if (!own.length) return [];
    const telling = own.filter((s) => s.text.split(/\s+/).length >= SAYS);
    const others = [...new Set(some.flatMap((s) => { const of = depts.ofWho(s.who); return of.includes(id) ? [] : of.length ? of.map(depts.nameOf) : [cap(s.who.replace(/-/g, ' '))]; }))];
    return [{
      day: dayOf(some[0].ts), row: roomKey(room.path, some), room: room.title, from: own[0].ts, to: own[own.length - 1].ts, others, count: own.length,
      said: (telling.length ? telling : own).slice(-TOLD).reverse().map((s) => ({ ...s, text: cap(s.text) })),
    }];
  })).sort((a, b) => b.to - a.to);
}

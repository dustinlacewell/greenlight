/** One message of a room or of a talk with a maker, as a page shows it. */
import { dayOf, hourOf, type Message } from '../../shared/history.ts';
import { plainly } from '../model/chat.ts';
import type { Spoken } from '../../../core/formats/talk.ts';
import { roomRows, type HistoryFacts, type Room } from '../model/history/rows.ts';

export function toldOfRoom(facts: HistoryFacts, room: Room, s: Spoken): Message {
  const dept = facts.depts.ofVoice(s.who);
  return { who: s.who, ...(/^director$/i.test(s.who) ? { director: true as const } : {}), ...(dept ? { dept } : {}), ts: s.ts, hour: hourOf(s.ts), text: plainly(s.text), named: facts.named(room, s) };
}

/** The row of the stretch a message lies in, and its place there. */
export function rowOfMessage(facts: HistoryFacts, room: Room, s: Spoken): { day: string; row: string; message: number } | undefined {
  const part = roomRows(facts, room).find((p) => p.said.includes(s));
  return part && { day: dayOf(part.row.ts), row: part.row.key, message: part.said.indexOf(s) };
}

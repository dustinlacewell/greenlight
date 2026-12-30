/** The conversation around one file, and the talks held about one shot or scene. Nothing is written. */
import { short } from '../../shared/folders.ts';
import { dayOf, type Around, type Message, type PlaceTalk } from '../../shared/history.ts';
import { plainly } from '../model/chat.ts';
import { aboutFile, headOf, meanwhile, voicesOf } from '../model/history/around.ts';
import type { History } from '../model/history/answers.ts';
import { shotIn } from '../model/history/learned.ts';
import { orderRow, type HistoryFacts } from '../model/history/rows.ts';
import { namesOf } from '../model/history/speaks.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { rowOfMessage, toldOfRoom } from './history-message.ts';
import { namedIn } from './history-rooms.ts';
import { learnedAbout } from './history-learned.ts';
import { pageTurns } from '../../../core/formats/record.ts';
import { pageText } from './talk-page.ts';

const NEAR = 10 * 60_000;
const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T')) || 0;

/** The talk with the maker who names the file in what they handed back; the one that ran while it was made comes first. */
function makersTalk(root: string, facts: HistoryFacts, path: string, made: number): { talk: TalkRow; ordered: boolean } | undefined {
  const names = namesOf(path, voicesOf(facts));
  const spoken = short(path);
  const found = facts.talks.filter((t) => {
    const text = pageText(root, t.page);
    if (!text.includes(names.stem)) return false;
    return pageTurns(text).some((x) => x.who === 'maker' && (x.text.includes(spoken) || (names.telling && names.whole.test(x.text))));
  }).map((talk) => ({ talk, ordered: at(talk.start) - NEAR <= made && made <= at(talk.last) + NEAR }))
    .sort((a, b) => +b.ordered - +a.ordered || a.talk.start.localeCompare(b.talk.start));
  return found[0];
}

export function messagesOfTalk(root: string, t: TalkRow, ts: number): Message[] {
  return pageTurns(pageText(root, t.page)).flatMap((turn) => {
    const text = plainly(turn.text);
    return text ? [{ who: turn.who === 'director' ? 'Director' : 'Maker', ...(turn.who === 'director' ? { director: true as const } : {}), hour: turn.hour, text, named: namedIn(root, turn.text, ts) }] : [];
  });
}

/** `beside`: where the talk that stands beside the file was held. */
function talkAround(root: string, facts: HistoryFacts, path: string): { told: Around; beside: string[] } {
  const made = facts.shot(path)!.mtime;
  const found = aboutFile(facts, path, made);
  const brought = found.find((x) => x.why === 'brought');
  const head = { ...headOf(facts, path, brought), made };
  if (brought) {
    const messages = found.map((x) => ({ ...toldOfRoom(facts, x.room, x.said), ...(x.part ? { part: plainly(x.part) } : {}), ...(x.why ? { why: x.why } : {}) }));
    const talk = rowOfMessage(facts, brought.room, brought.said);
    return { told: { ...head, from: 'about', messages, ...(talk ? { talk } : {}) }, beside: facts.places.ofPath(brought.room.path) };
  }
  const own = makersTalk(root, facts, path, made);
  if (own) {
    const order = orderRow(facts, [own.talk]);
    const messages = messagesOfTalk(root, own.talk, order.end!);
    const { stem } = namesOf(path, voicesOf(facts));
    const named = messages.findIndex((m) => !m.director && m.text.includes(stem));
    return { told: { ...head, from: 'order', ...(own.ordered ? { ordered: true as const } : {}), ...(named >= 0 ? { at: named } : {}), messages }, beside: order.places };
  }
  const then = meanwhile(facts, path, made);
  const talk = then && rowOfMessage(facts, then.room, then.some[0]);
  if (talk) return { told: { ...head, from: 'room', messages: [], talk: { day: talk.day, row: talk.row } }, beside: facts.places.ofPath(then.room.path) };
  return { told: { ...head, from: 'none', messages: [] }, beside: [] };
}

/** What was learned stands with the shot the file lies in; a copy or a daily lies in none, and goes with its talk. */
export function around(root: string, facts: HistoryFacts, path: string): Around {
  const { told, beside } = talkAround(root, facts, path);
  const shot = shotIn(facts.places.ofPath(path)) ?? shotIn(beside);
  const learned = shot ? learnedAbout(root, facts, shot) : [];
  return learned.length ? { ...told, learned } : told;
}

/** The talks of the rooms of a shot or scene, the newest first; where no room sat, the orders that worked on it. */
export function talksAbout(history: History, id: string): PlaceTalk[] {
  const rows = [...history.days.values()].flat().filter((r) => r.places.includes(id) && (r.what === 'room' || r.what === 'order'));
  const rooms = rows.filter((r) => r.what === 'room');
  return (rooms.length ? rooms : rows).sort((a, b) => b.ts - a.ts)
    .map((r) => ({ day: dayOf(r.ts), row: r.key, ts: r.ts, till: r.end ?? r.ts, who: r.who, words: r.what === 'order' ? r.name ?? '' : r.words ?? '' }));
}

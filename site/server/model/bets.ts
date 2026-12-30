/**
 * The crew's bets on what the patron will choose, each against what was shown and what they chose. A bet is told only
 * after they have chosen: until then nothing that leaves here says which. What was shown and chosen comes from the sent
 * list, the notes and the verdicts, never from the page of bets. Pure.
 */
import { decides, tookBackLine } from '../../../core/formats/answers.ts';
import { splitSaid } from '../../shared/said.ts';
import type { Note } from '../read/notes.ts';
import { pieces } from '../read/play-words.ts';
import type { Sent } from '../read/sent.ts';
import { stamp } from '../../../core/formats/times.ts';
import { unix } from '../../../core/formats/text.ts';
import { versionedOf, type Timeline } from '../../../core/formats/timeline.ts';
import type { Verdict } from '../read/verdicts.ts';
import { optionLines, type OptionLine as Option } from '../../../core/rules/choices.ts';
import { seenAsShots } from '../../../core/rules/shots.ts';

/** An option as it was sent. */
export type OptionLine = Option<Sent>;
export interface Bet { shot: string; ts: number; bet: number }
export type Outcome = 'hit' | 'half' | 'missed';
export interface BetOption { n: number; name: string; file: string; v: number; chosen: boolean }
export interface OpenBet { shot: string; name: string; ts: number; words: string; bet: number; outcome: Outcome; options: BetOption[] }
/** A bet that stands and is not told. `ts`: when the last of its options was sent, as the choice on the page has it. */
export interface SealedBet { shot: string; ts: number }
export interface Bets { open: OpenBet[]; sealed: SealedBet[] }

/** docs/formats/bets.md: "## 2027-03-01 18:10 | harbour/quay" and "- bet: 2" under it. */
export function readBets(text: string): Bet[] {
  return unix(text).split(/^## /m).slice(1).flatMap((block) => {
    const head = /^(\d{4}-\d\d-\d\d \d\d:\d\d) \| ([\w-]+(?:\/[\w-]+)?)\s*$/.exec(block.split('\n', 1)[0]);
    const bet = /^- bet: ([1-9])\s*$/m.exec(block);
    return head && bet ? [{ shot: head[2], ts: stamp(head[1]), bet: +bet[1] }] : [];
  });
}

/** "Fog. The far wall is gone." is called Fog. */
const nameOf = (words: string, n: number) => (/^[^.:;]{1,48}(?=[.:;]|$)/.exec(words.trim())?.[0].trim() || `Option ${n}`);

/** What the patron did about one shot: every note that decides, and every verdict on one of its files. */
export interface Judged { notes: Note[]; verdicts: Verdict[] }

/**
 * One showing: the options of one day, until the patron has chosen among them. What is sent after that is a new one.
 * `until`: where the next begins.
 */
export interface Showing { lines: OptionLine[]; from: number; until: number }

const day = (s: Sent) => s.at.slice(0, 10);

/** `lines`: the options of one shot, oldest first. */
export function showings(lines: OptionLine[], judged: Judged): Showing[] {
  const files = new Set(lines.map((l) => l.file));
  const acts = [
    ...judged.notes.filter((n) => decides(n.words)).map((n) => n.ts),
    ...judged.verdicts.filter((v) => v.file && files.has(v.file)).map((v) => v.ts),
  ];
  const out: Showing[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    const same = last && day(last.lines[0]) === day(line) && !acts.some((t) => t >= last.from && t < line.ts);
    if (same) last.lines.push(line);
    else {
      if (last) last.until = line.ts;
      out.push({ lines: [line], from: line.ts, until: Infinity });
    }
  }
  return out;
}

/** The newest line of each number: an option sent again takes the place of the one before. */
const optionsOf = (s: Showing): OptionLine[] => [...new Map(s.lines.map((l) => [l.n, l])).values()].sort((a, b) => a.n - b.n);

/** The note that stands: "Took back" takes the one before it away. */
function standing(notes: Note[]): Note | undefined {
  const stands: Note[] = [];
  for (const n of [...notes].sort((a, b) => a.ts - b.ts)) {
    if (n.words.startsWith(tookBackLine(''))) stands.pop();
    else if (decides(n.words)) stands.push(n);
  }
  return stands.at(-1);
}

const numbers = (text: string) => [...text.matchAll(/[1-9]/g)].map((m) => +m[0]);

/** "None of the 3: … 1 and 2 are maybe better": they took none and still named the better ones. */
function namedBetter(words: string): number[] {
  const m = /\b([1-9](?:\s*(?:,|and|&)\s*[1-9])*)\s+(?:is|are)\s+((?:[a-z]+\s+){0,2}?)(?:the\s+)?(?:best|better)\b/i.exec(words);
  return m && !/\bnot\b|n't|\bno\b/i.test(m[2]) ? numbers(m[1]) : [];
}

/** The best of the good marks: loved before liked. Mixed and refused are not a choice. */
function best(marks: { n: number; grade?: string }[]): number[] {
  const top = ['loved', 'liked'].find((g) => marks.some((m) => m.grade === g));
  return top ? marks.filter((m) => m.grade === top).map((m) => m.n) : [];
}

function fromNote(words: string): number[] {
  const { head, said } = splitSaid(words);
  if (/^Picked options? /.test(head)) return numbers(head.slice(0, head.indexOf(' of ')).replace(/^Picked options? /, ''));
  if (head.startsWith('Judged ')) return best([...head.matchAll(/([1-9]) (loved|liked|mixed|refused)/g)].map((m) => ({ n: +m[1], grade: m[2] })));
  return namedBetter(said);
}

export interface Choosing { chosen: number[]; words: string }

/** What they chose and said of one showing, or nothing while they have not chosen. `quoted`: see play-words.ts. */
export function choosing(showing: Showing, judged: Judged, quoted: Set<string>): Choosing | undefined {
  const options = optionsOf(showing);
  const within = (ts: number) => ts >= showing.from && ts < showing.until;
  const note = standing(judged.notes.filter((n) => within(n.ts)));
  const marks = options.flatMap((o) => {
    const [newest] = judged.verdicts.filter((v) => v.file === o.file && v.ts >= showing.from).sort((a, b) => b.ts - a.ts);
    return newest ? [{ n: o.n, grade: newest.grade, words: pieces(newest.words, quoted).join(' ') }] : [];
  });
  const there = (all: number[]) => all.filter((n) => options.some((o) => o.n === n));
  const theirs = () => [...new Set(marks.map((m) => m.words).filter(Boolean))].join(' ');
  if (note) return { chosen: there(fromNote(note.words)), words: splitSaid(note.words).said.trim() || theirs() };
  // Without a note: a good mark is a choice, and so is a mark on every one. One mark against one option is not yet.
  if (best(marks).length || marks.length === options.length) return { chosen: best(marks), words: theirs() };
  return undefined;
}

export const outcomeOf = (chosen: number[], bet: number): Outcome =>
  (!chosen.includes(bet) ? 'missed' : chosen.length === 1 ? 'hit' : 'half');

export interface Sources { timeline: Timeline; sent: Sent[]; notes: Note[]; verdicts: Verdict[]; quoted: Set<string>; version: (file: string) => number }
interface Placed { bet: Bet; showing: Showing; judged: Judged }

/** One bet for each showing: the last one written for it. */
function placed(bets: Bet[], src: Sources): Placed[] {
  const sent = optionLines(seenAsShots(src.timeline), src.sent);
  const out = new Map<string, Placed>();
  for (const bet of [...bets].sort((a, b) => a.ts - b.ts)) {
    const judged: Judged = { notes: src.notes.filter((n) => n.id === bet.shot), verdicts: src.verdicts };
    const written = new Date(bet.ts).toDateString();
    const showing = showings(sent.filter((l) => l.shot === bet.shot), judged)
      .findLast((s) => s.from <= bet.ts && new Date(s.from).toDateString() === written);
    if (showing) out.set(`${bet.shot}|${showing.from}`, { bet, showing, judged });
  }
  return [...out.values()];
}

/** Every bet against its showing: told where they have chosen, sealed where they have not. */
export function betsOf(bets: Bet[], src: Sources): Bets {
  const open: OpenBet[] = [];
  const sealed: SealedBet[] = [];
  const names = new Map(versionedOf(src.timeline).map((s) => [s.id, s.name]));
  for (const { bet: { shot, bet }, showing, judged } of placed(bets, src)) {
    const options = optionsOf(showing);
    const ts = Math.max(...options.map((o) => o.ts));
    const done = choosing(showing, judged, src.quoted);
    if (!done) sealed.push({ shot, ts });
    else if (options.some((o) => o.n === bet)) {
      open.push({
        shot, name: names.get(shot) ?? shot, ts, words: done.words, bet, outcome: outcomeOf(done.chosen, bet),
        options: options.map((o) => ({ n: o.n, name: nameOf(o.words, o.n), file: o.file, v: src.version(o.file), chosen: done.chosen.includes(o.n) })),
      });
    }
  }
  return { open: open.sort((a, b) => b.ts - a.ts), sealed };
}

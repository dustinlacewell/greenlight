/** The talk as it stands on the page: days between the messages, and each question together with its answer. Pure. */
import type { Said, Standing, Trouble } from '../../shared/director.ts';
import { replyIn, type Quote } from '../../shared/reply.ts';
import { when } from '../ui/format.ts';
import { partsOf, type Part } from './parts.ts';

export interface Answered { one: Said; /** missing: never decided */ answer?: Said }
export type Row =
  | { is: 'day'; key: string; ts: number }
  | { is: 'words'; key: string; one: Said; ts: number; /** the same person goes on, within a few minutes */ goesOn: boolean; /** and nothing of theirs follows at once: the hour stands under this one */ ends: boolean; /** what it replies to */ quote?: Quote; parts: Part[] }
  | { is: 'questions'; key: string; list: Answered[] }
  | { is: 'note'; key: string; one: Said; ts: number };

const NEAR = 5 * 60_000;
export const timeOf = (at: string): number => Date.parse(at.replace(' ', 'T')) || 0;

/** `open`: the questions that still wait; they stand above the writing box, not here. */
export function rowsOf(said: Said[], open: Set<string> = new Set()): Row[] {
  const answers = new Map(said.filter((s) => s.kind === 'answer').map((s) => [s.to, s]));
  const rows: Row[] = [];
  let day = '';
  let last: Said | undefined;
  for (const one of said) {
    if (one.kind === 'answer' || (one.kind === 'question' && open.has(one.id))) continue;
    const ts = timeOf(one.at);
    if (one.at.slice(0, 10) !== day) {
      day = one.at.slice(0, 10);
      rows.push({ is: 'day', key: day, ts });
      last = undefined;
    }
    if (one.kind === 'question') {
      const before = rows.at(-1);
      const answered = { one, answer: answers.get(one.id) };
      if (before?.is === 'questions') before.list.push(answered);
      else rows.push({ is: 'questions', key: one.id, list: [answered] });
      last = undefined;
    } else if (one.who === 'site') {
      rows.push({ is: 'note', key: one.id, one, ts });
      last = undefined;
    } else {
      const [before, goesOn] = [rows.at(-1), last?.who === one.who && ts - timeOf(last.at) < NEAR];
      if (goesOn && before?.is === 'words') before.ends = false;
      const { quote, words } = replyIn(one);
      rows.push({ is: 'words', key: one.id, one, ts, goesOn, ends: true, ...(quote ? { quote } : {}), parts: one.who === 'director' ? partsOf(words) : [{ is: 'text', text: words }] });
      last = one;
    }
  }
  return rows;
}

/** "9 questions, all approved" */
export function answersWords(list: Answered[]): string {
  const [yes, no] = [true, false].map((v) => list.filter((q) => q.answer?.yes === v).length);
  const none = list.length - yes - no;
  if (yes === list.length) return `${list.length} questions, all approved`;
  return `${list.length} questions: ${[yes && `${yes} approved`, no && `${no} denied`, none && `${none} unanswered`].filter(Boolean).join(', ')}`;
}

/** What comes from the server joins what is here already: each message once, in its order. */
export function joined(here: Said[], came: Said[]): Said[] {
  const known = new Set(here.map((s) => s.id));
  const fresh = came.filter((s) => !known.has(s.id));
  return fresh.length ? [...here, ...fresh] : here;
}

/** The line was mended and the newest page came whole: what had been read before it stays, and what plays there with it. */
export function renewed(here: Said[], came: Said[]): Said[] {
  const at = here.findIndex((s) => s.id === came[0]?.id);
  return at > 0 ? [...here.slice(0, at), ...came] : came;
}

/** It is busy with something of its own: that stands at the foot of the talk, where its next words will come. */
export const busy = (standing?: Standing): standing is Standing => standing?.state === 'working' && !standing.asked.length;

/** What it does now, or why it does nothing. */
export function nowWords({ state, doing, asked, atWork, trouble, outside }: Standing): string {
  if (outside?.away) return `${outside.name} is away since ${when(outside.away)}${outside.waits ? '. Your words wait for it' : ''}`;
  if (outside?.waits) return `Waiting for ${outside.name}`;
  if (asked.length) return 'Waiting for your answer';
  if (state === 'working') return doing ?? 'Thinking';
  const agents = atWork.filter((t) => t.maker).length;
  if (agents) return `Waiting for ${agents} ${agents === 1 ? 'agent' : 'agents'}`;
  if (state === 'asleep' && trouble) return 'Not running';
  return state === 'asleep' ? 'Asleep' : 'Ready';
}
/** What goes on this moment has three dots after it. */
export const live = (words: string): string => (words.endsWith('…') || / is away\b/.test(words) || words === 'Ready' || words === 'Asleep' || words === 'Not running' ? words : `${words}…`);
/** An error without a name is no end while something goes on: a request is sent again by itself, and a maker that comes back wakes the director. */
export function troubleShown({ trouble, state, atWork }: Standing): Trouble | undefined {
  if (trouble?.kind !== 'other') return trouble;
  if (state === 'working') return undefined;
  return atWork.some((t) => t.maker) ? { kind: 'other', words: 'A step failed. The departments are still at work.' } : trouble;
}
/** "2 agents, 1 program running" */
export function workWords(atWork: Standing['atWork']): string {
  const makers = atWork.filter((t) => t.maker).length;
  const programs = atWork.length - makers;
  const count = (n: number, what: string) => (n ? `${n} ${what}${n === 1 ? '' : 's'}` : '');
  return `${[count(makers, 'agent'), count(programs, 'program')].filter(Boolean).join(', ')} running`;
}

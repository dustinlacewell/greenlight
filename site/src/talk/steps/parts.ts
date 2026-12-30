/** How the whole of a step is laid out: beside one another, cut where it is very long, and why it failed. Pure. */
import { PICTURE, type StepWhole } from '../../../shared/steps.ts';
import { kindOf } from './kinds.ts';
import { messageIn } from './member.ts';

/** so many lines at the top and at the end stay of a long text, and so many signs are one line */
const [HEAD, TAIL, WIDE] = [16, 6, 90];
const heightOf = (line: string) => Math.max(1, Math.ceil(line.length / WIDE));
/** As much of it as so many lines hold. `cut`: how one line is cut */
function upTo(lines: string[], most: number, cut: (line: string, signs: number) => string): string[] {
  const taken: string[] = [];
  let room = most;
  for (const line of lines) {
    if (room <= 0) break;
    taken.push(cut(line, room * WIDE));
    room -= heightOf(line);
  }
  return taken;
}

export interface Folded { head: string; tail: string; /** what stands on the key between them */ more: string }
/** Undefined: short enough to stand there whole. */
export function folded(text: string): Folded | undefined {
  const lines = text.split('\n');
  if (lines.reduce((n, l) => n + heightOf(l), 0) <= HEAD + TAIL + 6) return undefined;
  const head = upTo(lines, HEAD, (l, n) => l.slice(0, n));
  const tail = upTo(lines.slice(head.length).reverse(), TAIL, (l, n) => l.slice(-n)).reverse();
  const hidden = lines.length - head.length - tail.length;
  return { head: head.join('\n'), tail: tail.join('\n'), more: hidden > 1 ? `Show ${hidden} more lines` : 'Show all' };
}

export interface Part { name: string; text: string; wrong?: boolean; /** nothing came yet: only its place stands there */ waits?: boolean }
/** These need no answer beside them: that it was done is seen by the step itself. */
const ALONE = new Set(['write', 'message', 'maker']);
/** What the program says to itself when it starts one. */
const LAUNCHED = /^Async agent launched[\s\S]*?(?:\n\n|$)/;
/** One part, or two that stand side by side where there is room. */
export function partsOfStep(step: StepWhole): Part[] {
  const { asked = '', wrong, took } = step;
  const kind = kindOf(step);
  const said = (step.said ?? '').replace(LAUNCHED, '').trimEnd();
  const change = kind === 'write' ? /^Take out:\n([\s\S]*?)\n\nPut in:\n([\s\S]*)$/.exec(asked) : null;
  const text = kind === 'message' ? messageIn(asked).text || asked : asked;
  const own: Part[] = change ? [{ name: 'Before', text: change[1] }, { name: 'After', text: change[2] }] : text ? [{ name: 'Input', text }] : [];
  if (said && (wrong || kind === 'maker' || !ALONE.has(kind) || !own.length)) return [...own, { name: wrong ? 'Error' : 'Output', text: said, ...(wrong ? { wrong } : {}) }];
  return took === undefined && !ALONE.has(kind) ? [...own, { name: 'Output', text: '', waits: true }] : own;
}

/** How many pictures came back, and the step without the lines that stand for them. */
export function picturesOf(whole: StepWhole): { pictures: number; step: StepWhole } {
  const lines = (whole.said ?? '').split('\n');
  // A command answers in words only: such a line in it is its own.
  const words = whole.kind === 'command' ? lines : lines.filter((l) => l !== PICTURE);
  return { pictures: lines.length - words.length, step: { ...whole, said: words.join('\n') } };
}

/** Why it failed, in its first line that says something. */
export function reasonOf(said = ''): string {
  const lines = said.replace(/<\/?[a-z_]+>/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const first = lines.find((l) => !/^exit code \d+$/i.test(l)) ?? lines[0];
  return first ? first.replace(/^error: /i, '').slice(0, 160) : 'Failed';
}

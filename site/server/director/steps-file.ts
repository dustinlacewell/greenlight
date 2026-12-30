/**
 * The steps on this disk (docs/formats/directors-steps.md). The director's program adds a line when a step begins and one
 * when it ends; the last line of an id holds. The site reads only what was added since it last looked.
 */
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Step, StepWhole } from '../../shared/steps.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import { closed, light } from './steps.ts';

export const MOST_STEPS = 5_000;
const fileOf = (root: string): string => ownFile(root, DIR.cache, 'steps.jsonl');
const lineOf = (step: StepWhole): string => `${JSON.stringify(step)}\n`;

function read(line: string): StepWhole | undefined {
  try {
    const one = JSON.parse(line) as StepWhole | null;
    return one && typeof one.id === 'string' && typeof one.began === 'number' && typeof one.words === 'string' ? one : undefined;
  } catch { return undefined; }
}

export function addStep(root: string, step: StepWhole): void {
  const path = fileOf(root);
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, lineOf(step));
}

/** One line for each of the newest steps, and what a program that is gone left open is closed. Pure. */
export function tidied(text: string, most = MOST_STEPS): StepWhole[] {
  const all = new Map(text.split('\n').flatMap((line) => read(line) ?? []).map((s) => [s.id, s]));
  const steps = [...all.values()].slice(-most);
  const last = steps.reduce((until, s) => Math.max(until, s.began + (s.took ?? 0)), 0);
  return steps.map((s) => (s.took === undefined ? closed(s, last) : s));
}
/** Only by the one program that holds the line of the production, before it does anything else. */
export function tidySteps(root: string): void {
  let text: string;
  try { text = readFileSync(fileOf(root), 'utf8'); } catch { return; }
  writeWhole(fileOf(root), tidied(text).map(lineOf).join(''));
}

interface Place { from: number; long: number }
export interface StepsRead { all(): Step[]; whole(id: string): StepWhole | undefined }
/** Keeps the small ones in memory and where each whole one stands. */
export function stepsIn(root: string): StepsRead {
  const path = fileOf(root);
  let known = new Map<string, { step: Step; place: Place }>();
  let [seen, which] = [0, 0];

  function pieceOf(file: number, { from, long }: Place): Buffer {
    const piece = Buffer.alloc(long);
    return piece.subarray(0, readSync(file, piece, 0, long, from));
  }
  function look<T>(then: (file: number) => T): T | undefined {
    let file: number;
    try { file = openSync(path, 'r'); } catch { known = new Map(); seen = 0; return undefined; }
    try {
      const { size, ino } = fstatSync(file);
      if (ino !== which || size < seen) { known = new Map(); [seen, which] = [0, ino]; }
      const news = pieceOf(file, { from: seen, long: size - seen });
      let from = 0;
      for (let end = news.indexOf(10); end >= 0; end = news.indexOf(10, from)) {
        const step = read(news.toString('utf8', from, end));
        if (step) known.set(step.id, { step: light(step), place: { from: seen + from, long: end - from } });
        from = end + 1;
      }
      seen += from;
      return then(file);
    } finally { closeSync(file); }
  }
  return {
    all: () => look(() => [...known.values()].map(({ step }) => step)) ?? [],
    whole: (id) => look((file) => { const one = known.get(id); return one && read(pieceOf(file, one.place).toString('utf8')); }),
  };
}

/** Those that stand under these messages. `first`: the talk begins with them, and what was done before any word belongs to them too. A maker's stand in its own window. Pure. */
export function stepsOf(steps: Step[], said: { id: string }[], first: boolean): Step[] {
  const ids = new Set(said.map((s) => s.id));
  return steps.filter((s) => !s.by && (s.after === undefined ? first : ids.has(s.after)));
}

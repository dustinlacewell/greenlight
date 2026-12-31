/** The briefing of one department: what `greenlight begin` and `greenlight find` bring, picked and shortened by a small model. */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Pages } from '../../../core/formats/folders.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { briefing, checked, question, SYSTEM } from './briefing.ts';
import type { Parts } from './rooms.ts';

/** One call to a small model. Fails where none answers. */
export type AskSmall = (question: { system: string; words: string; cwd: string }) => Promise<{ text: string; tokens: { read: number; written: number } }>;
/** The command of this repository: what it says. Fails with what it said when it leaves with a no. */
export type Greenlight = (...typed: string[]) => Promise<string>;

const COMMAND = join(import.meta.dirname, '..', '..', '..', 'command', 'main.ts');
/** The search counts so long at most, in ms. */
const PATIENCE = 180_000;
export const greenlightIn = (root: string): Greenlight => (...typed) => new Promise((done, fail) => {
  // Nothing cuts its answer off here, and nobody's news hang beneath it.
  const { BASH_MAX_OUTPUT_LENGTH: _, GREENLIGHT_ME: __, ...env } = process.env;
  const child = spawn(process.execPath, [COMMAND, ...typed], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: PATIENCE });
  let [out, err] = ['', ''];
  child.stdout.setEncoding('utf8').on('data', (piece: string) => { out += piece; });
  child.stderr.setEncoding('utf8').on('data', (piece: string) => { err += piece; });
  child.on('error', fail);
  child.on('close', (code) => (code === 0 ? done(out) : fail(new Error(err.trim().slice(0, 300) || `greenlight ${typed[0]} left with ${code}`))));
});

export interface Tools { root: string; pages: Pick<Pages, 'own'>; greenlight: Greenlight; small: AskSmall }

export function preparer({ root, pages, greenlight, small }: Tools): Parts['prepare'] {
  /** All departments search with the same order: once is enough. */
  const searches = new Map<string, Promise<string>>();
  const found = (words: string): Promise<string> => {
    if (!searches.has(words)) searches.set(words, greenlight('find', words).catch(() => ''));
    return searches.get(words)!;
  };
  /** The beginnings one after another: they write to one page, and each reads the whole house. */
  let line: Promise<unknown> = Promise.resolve();
  const begun = (job: string, place: string, department: string, words: string): Promise<string> => {
    const next = line.then(() => greenlight('begin', job, place, department, '--for', words));
    line = next.catch(() => {});
    return next;
  };

  return async ({ place, words, department, job }) => {
    const file = `${pages.own}/deliver/${job}.md`;
    const whole = `${pages.own}/begin/${job}.txt`;
    const failed: string[] = [];
    let handover = '';
    try {
      await begun(job, place, department, words);
      handover = readFileSync(join(root, whole), 'utf8');
    } catch (e) { failed.push((e as Error).message); }
    const search = await found(words);
    let answer: Awaited<ReturnType<AskSmall>> | undefined;
    if (handover) try {
      answer = await small({ system: SYSTEM, words: question({ department, place, words, handover, found: search }), cwd: tmpdir() });
    } catch (e) { failed.push((e as Error).message); }
    const picked = answer && checked(answer.text, `${handover}\n${search}`);
    const text = handover ? briefing({ handover, picked, file: whole }) : `Nothing could be prepared: ${failed[0]}. Run \`greenlight begin ${job} ${place} ${department}\` yourself.`;
    writeWhole(join(root, file), `${text}\n`);
    return { file, ...(answer ? answer.tokens : {}), ...(failed.length ? { failed: failed.join('; ').slice(0, 300) } : {}) };
  };
}

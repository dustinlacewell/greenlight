/**
 * The director as somebody outside of this site: an agent in a program of its own, which reaches us only through a shell
 * and can only ask. Words for it go into a mailbox on the disk, and what it says is read from a second file, so both sides
 * may start again at any time and nothing is lost (docs/formats/outside.md). It hears nothing here of a model, a size or a login.
 */
import { closeSync, fstatSync, openSync, readFileSync, readSync, rmSync, statSync } from 'node:fs';
import { appendLine } from '../../../core/store/append.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { mailIn, OUTSIDE, readIn, signIn, spokenIn, type From, type Mail, type ReadSoFar, type Sign } from '../../../core/formats/outside.ts';
import { mailboxIn } from '../../../core/outside.ts';
import { isAway, latest } from '../../../core/rules/outside.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import type { Runner } from './runner.ts';

/** ms */
const LOOK = 300;
const ANEW = 60_000;
/** The mailbox is cut to what it has not named when a program begins with more than this. */
const MOST_MAIL = 200;
const STOPS = '[The site: the patron pressed Stop. End what you do now and begin nothing new; your makers go on. Say in a sentence where you stopped, with --last.]';

const text = (path: string): string => { try { return readFileSync(path, 'utf8'); } catch { return ''; } };
const changed = (path: string): number => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
/** The whole lines behind `from`, and where they end. A file that is shorter now was begun anew. */
export function linesAfter(path: string, from: number): { text: string; at: number } {
  let file: number;
  try { file = openSync(path, 'r'); } catch { return { text: '', at: 0 }; }
  try {
    const { size } = fstatSync(file);
    const start = size < from ? 0 : from;
    const piece = Buffer.alloc(size - start);
    const read = piece.subarray(0, readSync(file, piece, 0, piece.length, start));
    const end = read.lastIndexOf(10) + 1;
    return { text: read.toString('utf8', 0, end), at: start + end };
  } finally { closeSync(file); }
}

/** Another one takes over there: what lies in the mailbox was not for it, and its word is not that of the one before. Only the numbers go on: whoever looks for a higher one finds it. */
export function emptyMailbox(root: string): void {
  const last = mailboxIn(ownFile(root, DIR.cache, '')).latest();
  rmSync(ownFile(root, DIR.cache, 'outside'), { recursive: true, force: true });
  if (last) writeWhole(ownFile(root, DIR.cache, OUTSIDE.sign), `${JSON.stringify({ at: 0, out: last, got: last, idle: true } satisfies Sign)}\n`);
}

export const outsideRunner = ({ look = LOOK, now = Date.now }: { look?: number; now?: () => number } = {}): Runner => async ({ folder, instructions, anew }, hear) => {
  const path = (name: keyof typeof OUTSIDE) => ownFile(folder, DIR.cache, OUTSIDE[name]);
  const since = now();
  const sign = () => signIn(text(path('sign')));
  const mail = mailIn(text(path('mail')));
  let last = latest(mail, sign());
  if (mail.length > MOST_MAIL) writeWhole(path('mail'), mail.filter((one) => one.n > sign().got || one.n === last).map((one) => `${JSON.stringify(one)}\n`).join(''));

  let page = '';
  function lay(words: string): void {
    if (words === page) return;
    writeWhole(path('handover'), `${words}\n`);
    page = words;
  }
  lay(instructions);
  let laid = now();

  const read: ReadSoFar = readIn(text(path('read')));
  read.makers = 0;
  const remember = () => writeWhole(path('read'), `${JSON.stringify(read)}\n`);
  remember();
  function put(words: string, more: Pick<Mail, 'stop'> & From = {}): void {
    appendLine(path('mail'), JSON.stringify({ n: ++last, at: now(), words, ...more } satisfies Mail));
  }

  /** a turn is open: something was sent, or it began to speak by itself, and its end was not told yet */
  let open = !sign().idle || sign().got < last;
  let told = '';
  let seen = -1;
  let taken = sign().got;
  /** The sign is read first and heard last: the command writes the words before the sign that the turn is over. */
  function listen(): void {
    const mark = changed(path('sign'));
    const { out, got, idle, at, sent } = sign();
    const came = linesAfter(path('said'), read.at);
    for (const { words } of spokenIn(came.text)) { open = true; hear({ is: 'works' }); hear({ is: 'says', words }); }
    if (came.at !== read.at) { read.at = came.at; remember(); }
    const [gone, waits] = [isAway({ out, got, idle, at, sent }, since, now()), idle && out < last];
    const state = JSON.stringify([gone, waits]);
    if (state !== told) { told = state; hear({ is: 'outside', waits, ...(gone ? { away: at || since } : {}) }); }
    if (mark === seen) return;
    seen = mark;
    if (open && got >= last && taken < last) { taken = got; hear({ is: 'thinks', anew: true }); } else if (open && !waits && !idle) hear({ is: 'works' });
    if (open && idle && got >= last) { open = false; hear({ is: 'rests' }); }
  }
  let over = false;
  const beat = setInterval(() => {
    try {
      listen();
      if (anew && now() - laid >= ANEW) { laid = now(); lay(anew()); }
    } catch (e) { console.error('the director from outside:', (e as Error).message); }
  }, look);
  // Whoever began this is told only once it holds the session.
  hear(open ? { is: 'works' } : { is: 'rests' });

  return {
    send(words, from) { put(words, from); open = true; seen = -1; hear({ is: 'works' }); },
    /** Nobody knows when it hears of it: its next call says it. */
    async stop() { put(STOPS, { stop: true }); open = true; seen = -1; },
    async stopOne(id) { put(`[The site: the patron wants this maker stopped: ${id}. Stop it, and see what it left.]`); open = true; seen = -1; },
    async letGo() { /* its steps run elsewhere */ },
    async size() { return undefined; },
    async use() { /* its model is chosen elsewhere */ },
    compact() { /* its memory is its own */ },
    end() { if (!over) clearInterval(beat); over = true; },
  };
};

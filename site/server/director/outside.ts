/**
 * The director as somebody outside of this site: an agent in a program of its own, which reaches us only through a shell
 * and can only ask. Words for it go into a mailbox on the disk, and what it says is read from a second file, so both sides
 * may start again at any time and nothing is lost (docs/formats/outside.md). It hears nothing here of a model, a size or a login.
 */
import { readFileSync, rmSync, statSync } from 'node:fs';
import { appendLine } from '../../../core/store/append.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { askedIn, mailIn, OUTSIDE, outsideIn, readIn, signIn, spokenIn, type From, type Mail, type ReadSoFar, type Sign } from '../../../core/formats/outside.ts';
import { mailboxIn } from '../../../core/outside.ts';
import { isAway, latest } from '../../../core/rules/outside.ts';
import { linesAfter } from '../base/lines-after.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import { journalAt } from './journal.ts';
import { endedIn, makersOutside } from './makers-outside.ts';
import type { Runner } from './runner.ts';

/** ms */
const LOOK = 300;
const ANEW = 60_000;
/** So often the disk is asked whether a maker has ended. */
const MAKERS = 2000;
/** The mailbox is cut to what it has not named when a program begins with more than this. */
const MOST_MAIL = 200;
const STOPS = '[The site: the patron pressed Stop. End what you do now and begin nothing new; your makers go on. Say in a sentence where you stopped, with --last.]';

const text = (path: string): string => { try { return readFileSync(path, 'utf8'); } catch { return ''; } };
const changed = (path: string): number => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
/** Another one takes over there: what lies in the mailbox was not for it, and its word is not that of the one before. Only the numbers go on: whoever looks for a higher one finds it. */
export function emptyMailbox(root: string): void {
  const last = mailboxIn(ownFile(root, DIR.cache, '')).latest();
  rmSync(ownFile(root, DIR.cache, 'outside'), { recursive: true, force: true });
  if (last) writeWhole(ownFile(root, DIR.cache, OUTSIDE.sign), `${JSON.stringify({ at: 0, out: last, got: last, idle: true } satisfies Sign)}\n`);
}

export const outsideRunner = ({ look = LOOK, now = Date.now }: { look?: number; now?: () => number } = {}): Runner => async ({ folder, instructions, anew, journal: noted }, hear) => {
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

  const makers = makersOutside(endedIn(folder), now);
  const follow = (file: string | undefined) => (file ? journalAt(file, { root: folder, makers, now }) : undefined);
  let [file, journal, chosen] = [noted, follow(noted), changed(path('account'))];
  /** Its account can be given another journal while it directs. */
  function followNew(): void {
    const mark = changed(path('account'));
    if (mark === chosen) return;
    chosen = mark;
    const mine = outsideIn(text(path('account')));
    if (mine && mine.journal !== file) [file, journal] = [mine.journal, follow(mine.journal)];
  }
  /** a turn is open: something was sent, or it began to speak by itself, and its end was not told yet */
  let open = !sign().idle || sign().got < last;
  /** the page was told that it works, and not yet that it rests: it can go on after its last words */
  let works = open;
  /** when its last turn ended */
  let rested = sign().at;
  const goesOn = (): void => { works = true; hear({ is: 'works' }); };
  let told = '';
  let seen = -1;
  let taken = sign().got;
  let [atWork, looked] = ['[]', 0];
  /** `next` does not tell it to end while makers work for it. */
  function hearMakers(): void {
    looked = now();
    const list = makers.list();
    if (JSON.stringify(list) === atWork) return;
    atWork = JSON.stringify(list);
    hear({ is: 'atWork', list });
    if (read.makers !== list.length) { read.makers = list.length; remember(); }
  }
  /** The sign is read first and heard last: the command writes the words before the sign that the turn is over. */
  function listen(): void {
    followNew();
    const mark = changed(path('sign'));
    const mine = sign();
    const { at, idle, out } = mine;
    const came = linesAfter(path('said'), read.at);
    const news = journal?.news(open ? undefined : rested) ?? [];
    for (const h of news) {
      if (h.is === 'does' && !h.by && !works) goesOn();
      // The end of what it began before it rested begins no work.
      if (h.is !== 'thinks' || works) hear(h);
    }
    if (news.length || now() - looked >= MAKERS) hearMakers();
    for (const { words } of spokenIn(came.text)) { open = true; goesOn(); hear({ is: 'says', words }); }
    if (came.at !== read.at) { read.at = came.at; remember(); }
    const life = Math.max(journal?.heardAt() ?? 0, askedIn(text(path('asked'))));
    const [gone, waits] = [isAway(mine, since, now(), life), idle && out < last];
    const state = JSON.stringify([gone, waits]);
    if (state !== told) { told = state; hear({ is: 'outside', waits, ...(gone ? { away: Math.max(at, life) || since } : {}) }); }
    if (mark !== seen) hearSign(mine, waits);
    seen = mark;
    if (works && !open && !journal?.works(rested)) { works = false; hear({ is: 'rests' }); }
  }
  function hearSign({ got, idle, at }: Sign, waits: boolean): void {
    if (open && got >= last && taken < last) { taken = got; hear({ is: 'thinks', anew: true }); } else if (open && !waits && !idle) goesOn();
    if (open && idle && got >= last) [open, rested] = [false, at];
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
    send(words, from) { put(words, from); open = true; seen = -1; goesOn(); },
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

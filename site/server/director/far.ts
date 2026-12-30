/**
 * The director as the site has it: at the other end of the line, in its own program. The site starts that program when it
 * is needed and nobody answers, and never ends it. What was asked while the line was broken is asked again.
 */
import { connect, type Socket } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import type { News, Said, Standing } from '../../shared/director.ts';
import { wire, type Ask, type Doing, type Talker, type Tell } from './link.ts';
import { troubleOf } from './trouble.ts';

export interface Way {
  line(): string;
  /** of the code of this site. A program of another one is asked to leave when it has nothing in hand. None: another site looks after the program, and this one takes it as it is. */
  version(): string | undefined;
  /** starts the director's program */
  start(): void;
  /** work was cut off: the program is started without being asked */
  owed(): boolean;
  /** how long it may take until it answers, in ms */
  patience?: number;
  /** a line that breaks sooner than this, in ms, is not tried again by itself: the program falls each time it starts */
  brief?: number;
}
const STEP = 100;
interface Open { ask: Ask; done(v: unknown): void; fail(e: Error): void }

const reached = (line: string): Promise<Socket | undefined> => new Promise((done) => {
  const socket = connect(line);
  socket.once('connect', () => done(socket));
  socket.once('error', () => done(undefined));
});

export function farDirector({ line, version, start, owed, patience = 20_000, brief = 3000 }: Way): Talker {
  const pages = new Set<(news: News) => void>();
  const open = new Map<number, Open>();
  let standing: Standing = { state: 'asleep', atWork: [], asked: [] };
  let put: ((ask: Ask) => void) | undefined;
  let socket: Socket | undefined;
  let linking: Promise<void> | undefined;
  /** where nobody answers, the program is to be started */
  let needed = false;
  let tried = false;
  /** the program at the other end was asked to leave: its end is no fall */
  let leaves = false;
  let over = false;
  let count = 0;

  const tell = (news: News) => { if (news.standing) standing = news.standing; for (const page of pages) page(news); };

  function hear(message: Tell): void {
    if ('hello' in message) {
      // What was said while the line was broken is not told again: whoever shows the talk reads it anew.
      tell({ standing: message.hello.standing, whole: true });
      const own = version();
      if (own && message.hello.version !== own) { leaves = true; put?.({ n: 0, do: 'leave', with: [] }); }
    } else if ('news' in message) tell(message.news);
    else {
      const one = open.get(message.n);
      open.delete(message.n);
      if (message.error !== undefined) one?.fail(new Error(message.error));
      else one?.done(message.done);
    }
  }
  function giveUp(): void {
    const trouble = troubleOf('program');
    tell({ standing: { state: 'asleep', atWork: [], asked: [], trouble } });
    for (const one of open.values()) one.fail(new Error(trouble.words));
    open.clear();
  }
  function linked(to: Socket): void {
    const since = Date.now();
    socket = to;
    leaves = false;
    put = wire<Tell, Ask>(to, hear);
    to.on('error', () => { /* its end says it */ });
    to.on('close', () => {
      socket = put = undefined;
      if (over) return;
      tell({ standing: { state: 'asleep', atWork: [], asked: [] } });
      if (!open.size && !owed()) return;
      if (!leaves && Date.now() - since < brief) giveUp();
      else void link(true);
    });
    for (const { ask } of open.values()) put(ask);
  }
  async function find(): Promise<void> {
    let first = await reached(line());
    if (!first && needed) {
      tried = true;
      start();
      for (const until = Date.now() + patience; !first && !over && Date.now() < until;) {
        await pause(STEP);
        first = await reached(line());
      }
    }
    if (over) return void first?.destroy();
    if (first) return linked(first);
    if (tried) giveUp();
  }
  function link(start: boolean): Promise<void> {
    if (put || over) return Promise.resolve();
    needed ||= start;
    return linking ??= find().catch((e: Error) => console.error('the line to the director:', e.message)).finally(() => {
      linking = undefined;
      const missed = needed && !tried;
      needed = tried = false;
      // It was needed only after it had been looked whether somebody is there.
      if (missed && !put) void link(true);
    });
  }
  const ask = <T>(what: Doing, ...given: unknown[]) => new Promise<T>((done, fail) => {
    const one: Ask = { n: ++count, do: what, with: given };
    open.set(one.n, { ask: one, done: done as (v: unknown) => void, fail });
    if (put) put(one);
    else void link(true);
  });

  return {
    say: (words, more) => ask<Said>('say', words, more),
    answer: (id, yes, forGood) => ask<boolean>('answer', id, yes, forGood),
    stop: () => ask<void>('stop'),
    stopOne: (id) => ask<void>('stopOne', id),
    again: () => ask<void>('again'),
    compactAt: (tokens) => ask<void>('compactAt', tokens),
    compact: () => ask<void>('compact'),
    choose: (pair) => ask<void>('choose', pair),
    // An older program would take one from outside for the standard login: it does not know this word, and says so.
    useAccount: (id, folder, outside) => (outside ? ask<boolean>('useOutside', id, outside) : ask<boolean>('useAccount', id, folder)),
    stayOnAccount: () => ask<boolean>('stayOnAccount'),
    wake: () => { void link(owed()); },
    listen(page) {
      pages.add(page);
      // Another site of this production may have started it since.
      void link(false);
      return { standing, stop: () => { pages.delete(page); } };
    },
    end() { over = true; socket?.destroy(); },
  };
}

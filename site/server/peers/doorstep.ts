/** Who calls us, and what they are given. A caller is known by its key alone; one we do not know may only try an invitation, and hears the same no whatever was wrong. */
import type { Link } from './transport.ts';
import { answerOne } from './talk.ts';

const MINUTE = 60_000;
/** tries at an invitation in one minute, of everybody together: a password of 16 random bytes needs no more */
const TRIES = 10;
/** strangers at the door at the same time, and how long each may stand there, in ms */
const STRANGERS = 8;
const STAY = 20_000;
/** questions of one link that are answered at the same time */
const AT_ONCE = 4;

interface Parts {
  now(): Date;
  knows(key: string): boolean;
  /** how they shall see us, if the password is good for this key */
  join(key: string, password: unknown, name: unknown): Promise<string | undefined>;
  shelf(key: string): Promise<unknown>;
  file(mark: string): Promise<Uint8Array>;
  /** what it shares has changed */
  news(key: string): void;
}

export function doorstepOf({ now, knows, join, shelf, file, news }: Parts) {
  let tries: number[] = [];
  let strangers = 0;
  const mayTry = (): boolean => {
    const time = now().getTime();
    tries = tries.filter((then) => time - then < MINUTE);
    return tries.length < TRIES && !!tries.push(time);
  };

  async function answer(key: string, { ask, password, name, mark }: Record<string, unknown>): Promise<Uint8Array | undefined> {
    if (ask === 'join') {
      const as = mayTry() ? await join(key, password, name) : undefined;
      return as === undefined ? undefined : Buffer.from(JSON.stringify({ name: as }));
    }
    if (!knows(key)) return undefined;
    if (ask === 'news') { news(key); return Buffer.from('{}'); }
    if (ask === 'shelf') return Buffer.from(JSON.stringify(await shelf(key)));
    return ask === 'file' && typeof mark === 'string' ? file(mark) : undefined;
  }

  async function loop(link: Link): Promise<void> {
    for (;;) {
      const stream = await link.accept();
      if (!stream) return;
      await answerOne(stream, (question) => answer(link.key, question));
    }
  }
  /** Answers over this link until it is closed. */
  const serve = (link: Link): void => { for (let k = 0; k < AT_ONCE; k++) void loop(link).catch(() => link.close()); };
  return {
    serve,
    /** A stranger does not stay, and there is room for few. One who joined meanwhile may. */
    meet(link: Link): void {
      if (strangers >= STRANGERS) return link.close();
      strangers++;
      const timer = setTimeout(() => { if (!knows(link.key)) link.close(); }, STAY);
      timer.unref();
      void link.closed.catch(() => {}).then(() => { strangers--; clearTimeout(timer); });
      serve(link);
    },
  };
}

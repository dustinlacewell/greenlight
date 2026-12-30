/**
 * The mailbox between the site and a director from outside, as it lies on the disk (docs/formats/outside.md). Whoever
 * speaks for that director comes through here, by a command or by the site's door for its bridge, so both do the same deed.
 */
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { jsonText } from './formats/json.ts';
import { mailIn, OUTSIDE, signIn, type Mail, type Sign, type Spoken } from './formats/outside.ts';
import { latest } from './rules/outside.ts';
import { appendLine } from './store/append.ts';
import { read } from './store/files.ts';
import { held } from './store/lock.ts';
import { writeWhole } from './store/whole.ts';

/** `folder`: what the site keeps for its director in the cache. */
export function mailboxIn(folder: string) {
  const path = (name: 'mail' | 'said' | 'sign') => join(folder, OUTSIDE[name]);
  const mail = (): Mail[] => mailIn(read(path('mail')));
  const sign = (): Sign => signIn(read(path('sign')));
  /** One call after another: `job` is given the sign as it stands, and gives the new one. */
  const change = (job: (sign: Sign) => Sign): Promise<Sign> => held(path('sign'), () => {
    const next = job(sign());
    writeWhole(path('sign'), `${jsonText(next)}\n`);
    return next;
  });
  return {
    mail, sign, change,
    /** The number of the newest thing for it. It never falls. */
    latest: (): number => latest(mail(), sign()),
    /** First the words, then the sign, which can say that the turn is over: whoever reads the sign finds the words. */
    async say({ at, words, last }: Omit<Spoken, 'id'>, job: (sign: Sign) => Sign): Promise<{ id: string; sign: Sign }> {
      const id = `o-${randomBytes(6).toString('hex')}`;
      appendLine(path('said'), jsonText({ id, at, words, ...(last ? { last } : {}) } satisfies Spoken));
      return { id, sign: await change(job) };
    },
  };
}
export type Mailbox = ReturnType<typeof mailboxIn>;

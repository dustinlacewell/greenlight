/** The shell round the inbox: it makes one change after another, and hands out what is due. It decides nothing. */
import { fullUntil } from '../../allowance/file.ts';
import { changeInbox, readInbox, setAside } from './file.ts';
import { due, SOON, step, type Broke, type Happened, type Inbox, type Item } from './inbox.ts';
import { wordsOf } from './words.ts';

/** So long it is not tried again where no session could be had, in ms. */
export const HOLD = 60_000;
export interface Taken { ids: string[]; words: string }

const lostWords = (aside: string) => `[The site: the list of what wakes you could not be read, so it was begun anew; the old one lies at \`${aside}\`. What the patron did in the last hours may not have reached you: look at the newest verdicts, hearts, notes and comments. This is not from the patron.]`;

/** A program that fell had handed these over, and that turn never ended: they come again at once, and say so. */
function begun(inbox: Inbox, now: number): Inbox {
  return step(inbox, { is: 'ended', now: now - SOON, broke: { why: 'the director\'s program ended' } });
}

/** One for each program of the director. */
export function openBox(root: string, now: () => number = Date.now) {
  let line: Promise<unknown> = Promise.resolve();
  let heldUntil = 0;
  const queued = <T>(job: () => Promise<T>): Promise<T> => {
    const next = line.then(job);
    line = next.catch(() => {});
    return next;
  };
  const change = (to: (inbox: Inbox) => Inbox) => queued(() => changeInbox(root, to));
  const apply = (h: Happened) => change((inbox) => step(inbox, h));

  queued(async () => {
    const aside = setAside(root, now());
    if (aside) console.error('the inbox could not be read; it is kept at', aside);
    await changeInbox(root, (inbox) => (aside
      ? { ...step(inbox, { is: 'came', wakes: [{ id: `lost:${now()}`, from: 'crew', words: lostWords(aside), at: now() }] }), blind: true }
      : begun(inbox, now())));
  }).catch((e: Error) => console.error('the inbox:', e.message));

  const waiting = (): Item[] => { try { return due(readInbox(root), now()); } catch { return []; } };

  return {
    read: (): Inbox => readInbox(root),
    change,
    apply,
    /** What is due, written down as handed over before anybody has it. */
    take: () => queued(async (): Promise<Taken | undefined> => {
      let taken: Item[] = [];
      await changeInbox(root, (inbox) => {
        taken = due(inbox, now());
        return step(inbox, { is: 'handed', ids: taken.map((i) => i.id) });
      });
      return taken.length ? { ids: taken.map((i) => i.id), words: wordsOf(taken) } : undefined;
    }),
    /** Where the limit did not say when it ends, the last known numbers may. Gives back what was put aside for good. */
    async ended(broke?: Broke, but: string[] = []): Promise<Inbox['failed']> {
      const at = now();
      const told = broke?.kind === 'limit' && !(broke.until && broke.until > at) ? { ...broke, until: fullUntil(root, at) } : broke;
      let failed: Inbox['failed'] = [];
      await change((inbox) => {
        const next = step(inbox, { is: 'ended', now: at, broke: told, but });
        failed = next.failed.slice(inbox.failed.length);
        return next;
      });
      return failed;
    },
    /** Something waits that may be tried now. */
    has: (): boolean => now() >= heldUntil && waiting().length > 0,
    /** No session could be had: it all stays, and is tried again in a moment. */
    hold(): void { heldUntil = now() + HOLD; },
    hurry(): Promise<Inbox> {
      heldUntil = 0;
      return apply({ is: 'hurried' });
    },
  };
}
export type Box = ReturnType<typeof openBox>;

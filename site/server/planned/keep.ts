/** Hands the director each planned event when it is due, and sees how the turn ended. It runs in the director's program, of which a production has one, however many sites it has. */
import type { News, Standing } from '../../shared/director.ts';
import { clockText } from '../write/notes.ts';
import { QUIET } from '../director/hour.ts';
import type { Due } from './plans.ts';
import { handOut, turnEnded } from './store.ts';
import { whenWords } from './when.ts';

const LOOK = 10_000;

/** Pure. */
export const dueWords = ({ plan, at, late }: Due): string => `[The site: a planned event is due (${plan.id}, ${whenWords(plan.when)}). It was written down earlier; the patron is not writing to you now. ${
  late ? `It was due at ${clockText(new Date(at))}: nobody was there to hand it over, so it comes late, and only once. See whether it still makes sense. ` : ''
}If you are in the middle of a step, finish it first. Do what it says, then go on with your work. What you write is shown to the patron: if there is nothing they need to hear, write only ${QUIET}, which is not shown.]\n\n<planned title="${plan.title.replaceAll('"', "'")}">\n${plan.words}\n</planned>`;

/** How the turn ended: `done`, or why it broke off. Nothing: it goes on. Pure. */
export function turnOver({ state, trouble }: Standing): { why?: string } | undefined {
  if (state === 'working') return undefined;
  if (trouble) return { why: trouble.words };
  return state === 'asleep' ? { why: 'The director\u2019s program ended.' } : {};
}

interface Plans { root: string; tell(words: string): void; /** the director's news */ listen(hear: (news: News) => void): { stop(): void }; look?: number; now?: () => number }
/** Returns what ends it. */
export function keepThePlans({ root, tell, listen, look = LOOK, now = Date.now }: Plans): () => void {
  let last = '';
  /** The same trouble is told once, and never stops the clock. */
  const safely = (job: () => void) => {
    try { job(); last = ''; } catch (e) {
      if ((e as Error).message !== last) console.error('the planned events:', last = (e as Error).message);
    }
  };
  /** a turn has run since the last end: only then can its end be that of the one they were handed over in */
  let ran = false;
  let latest: Standing | undefined;
  const { stop } = listen(({ standing }) => {
    if (!standing) return;
    latest = standing;
    ran ||= standing.state === 'working';
    // Its rest and its trouble are told one after the other.
    queueMicrotask(() => {
      const over = ran && turnOver(latest!);
      if (!over) return;
      ran = false;
      safely(() => turnEnded(root, over.why));
    });
  });
  const watch = setInterval(() => safely(() => { for (const due of handOut(root, now())) tell(dueWords(due)); }), look);
  return () => { clearInterval(watch); stop(); };
}

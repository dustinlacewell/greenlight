/**
 * A switch to another account, step by step: the makers are told to save, the last ones are stopped, and at the end of the
 * turn the talk moves over. Until then it can be taken back. When and how each step is done stands in director.ts.
 */
import type { AccountNews, Waiting } from '../../shared/accounts.ts';
import type { AtWork, Standing } from '../../shared/director.ts';
import { masked } from './mask.ts';

export const WINDS_DOWN = 5 * 60_000;
/** Between the end of a maker and the turn it begins there is a moment. */
const CALM = 3000;
const LOOK = 1000;

/** `stopped`: it did not end by itself in time. */
export interface Laid { id: string; what: string; stopped: boolean }

/** The program has no way to speak to one maker from outside: the director hands the order on. */
export const orderWords = (makers: AtWork[], minutes: number, across = false): string => [
  across ? '[The site: the patron hands this film to another director, who goes on from its pages and this talk. The makers do not go along, so they wind down now. Do this before anything else:'
    : '[The site: the patron moves you to another account. This talk goes on there, whole. The makers do not go along, so they wind down now. Do this before anything else:',
  ...(makers.length ? ['1. Send each of these makers this message: "Save now. Commit what works. Write your next step into your take-over page. Do not finish the work. Start nothing new. Leave whatever is in the line of the graphics card as it is. Then end your turn, and name your take-over page in your last sentence."',
    ...makers.map((m) => `   - ${m.id}: ${m.what}`)] : []),
  `${makers.length ? '2. ' : ''}End the programs you left running yourself, but nothing that is in the line of the graphics card.`,
  `${makers.length ? '3. ' : ''}Begin nothing new, and end your turn.`,
  `Whoever still works in ${minutes} minutes is stopped.]`].join('\n');

const listed = (all: Laid[]) => all.map((m) => `- ${m.what} (${m.id}): ${m.stopped ? 'stopped before it was done; look at what it left in its folder' : 'ended by itself; its last words name its take-over page'}`);
export const arrivedWords = (makers: Laid[]): string => [
  '[The site: you run on another account now, and this talk came with you. Your memory folder and the general instructions are those of this account: what you miss from them stands in the old one.',
  ...(makers.length ? ['These makers were wound down for it:', ...listed(makers), 'Wake each one with a message to its id. If that does not work, start a fresh one from its take-over page.'] : []),
  'This is not from the patron.]'].join('\n');
/** Between our own session and a director from outside nothing goes along but the pages. */
export const leftWords = (makers: Laid[]): string => (makers.length
  ? ['[The site: these makers of the director before you were wound down:', ...listed(makers), 'You cannot wake them: start a fresh one from its take-over page. This is not from the patron.]'].join('\n') : '');
export const stayedWords = (makers: Laid[], why: string): string => [
  `[The site: the move to the other account did not come about: ${why}. You go on where you were.`,
  ...(makers.length ? ['These makers were wound down for it:', ...listed(makers), 'Wake each one with a message to its id, or start a fresh one from its take-over page.'] : []),
  'This is not from the patron.]'].join('\n');
const calledOffWords = '[The site: the patron took the move to the other account back. Makers you have told to wind down may go on: tell them so, and wake those that have ended. This is not from the patron.]';

interface Parts {
  uses(): string;
  /** `late`: the time to save is over */
  standing(late?: boolean): Standing;
  /** another director takes over there: nothing but the pages goes along */
  across(id: string): boolean;
  /** words are on their way, or something else is being done with the session */
  inHand(): boolean;
  /** why it cannot run there; nothing where it can */
  hinders(id: string): Promise<string | undefined>;
  tell(words: string): void;
  stopOne(id: string): Promise<void>;
  /** why it did not work; the old account goes on then */
  move(id: string, makers: Laid[]): Promise<string | undefined>;
  show(news: AccountNews): void;
  now(): number;
  patience?: number; calm?: number; look?: number;
}
export function winding({ uses, standing, across, inHand, hinders, tell, stopOne, move, show, now, patience = WINDS_DOWN, calm = CALM, look = LOOK }: Parts) {
  interface Going { to: string; until: number; step: Waiting['step']; checked: boolean; ordered: boolean; makers: Map<string, Laid>; stops: Set<string>; quiet?: number }
  let going: Going | undefined;
  let failed: string | undefined;
  let watch: ReturnType<typeof setInterval> | undefined;

  function news(): void {
    const { atWork, state, asked } = standing();
    const makers = atWork.filter((t) => t.maker).length;
    show({ id: uses(), ...(failed ? { failed } : {}), ...(going ? { waiting: {
      to: going.to, step: going.step, makers, programs: atWork.length - makers, ...(going.step === 'saving' ? { until: going.until } : {}),
      ...(state === 'working' && going.step === 'saving' ? { turn: true as const } : {}), ...(asked.length ? { asked: true as const } : {}) } } : {}) });
  }
  function over(why?: string): void {
    clearInterval(watch);
    going = undefined;
    failed = why;
    news();
  }
  function stopTheLast(mine: Going): void {
    for (const { id, maker } of standing().atWork) {
      if (!maker || mine.stops.has(id)) continue;
      mine.stops.add(id);
      const laid = mine.makers.get(id);
      if (laid) laid.stopped = true;
      stopOne(id).catch((e: Error) => { mine.stops.delete(id); console.error('a maker was not stopped:', e.message); });
    }
  }
  function step(): void {
    const mine = going;
    if (!mine?.checked || mine.step === 'moving') return;
    const late = now() >= mine.until;
    const { atWork, state, asked } = standing(late);
    for (const { id, what, maker } of atWork) if (maker && !mine.makers.has(id)) mine.makers.set(id, { id, what, stopped: false });
    if (!mine.ordered && (state === 'working' || atWork.length)) {
      mine.ordered = true;
      tell(orderWords(atWork.filter((t) => t.maker), Math.round(patience / 60_000), across(mine.to)));
    }
    if (late) stopTheLast(mine);
    // Programs get the same time. What draws on the card runs apart from the session, and its end does not reach it.
    const quiet = state !== 'working' && !asked.length && !inHand() && !atWork.some((t) => t.maker || !late);
    mine.quiet = quiet ? mine.quiet ?? now() : undefined;
    news();
    if (mine.quiet === undefined || now() - mine.quiet < (mine.ordered ? calm : 0)) return;
    mine.step = 'moving';
    news();
    move(mine.to, [...mine.makers.values()]).catch((e: Error) => masked(e.message) || 'it broke off').then((why) => { if (going === mine) over(why); });
  }
  async function begin(mine: Going): Promise<void> {
    const { to } = mine;
    const why = await hinders(to).catch(() => undefined);
    if (going !== mine || mine.to !== to || mine.step === 'moving') return;
    if (why) return over(why);
    mine.checked = true;
    step();
    if (going === mine) { clearInterval(watch); watch = setInterval(step, look); }
  }
  return {
    news,
    going: (): boolean => !!going,
    moving: (): boolean => going?.step === 'moving',
    /** False: the talk is moving already. */
    use(to: string): boolean {
      if (going?.step === 'moving') return false;
      if (going?.to === to) return true;
      if (to === uses()) { failed = undefined; if (going) this.stay(); else news(); return true; }
      if (going) { going.to = to; going.checked = going.ordered; }
      else going = { to, until: now() + patience, step: 'saving', checked: false, ordered: false, makers: new Map(), stops: new Set() };
      failed = undefined;
      news();
      const mine = going;
      if (!mine.ordered) void begin(mine);
      else void hinders(to).then((why) => { if (why && going === mine && mine.to === to && mine.step === 'saving') { over(why); tell(calledOffWords); } }, () => {});
      return true;
    },
    stay(): boolean {
      if (!going) return true;
      if (going.step === 'moving') return false;
      const { ordered } = going;
      over();
      if (ordered) tell(calledOffWords);
      return true;
    },
    failed(why: string): void { failed = why; news(); },
    end(): void { clearInterval(watch); going = undefined; },
  };
}

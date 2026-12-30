/** What the page of the accounts says. Pure. */
import type { Account, Accounts, Checked, Waiting } from '../../../shared/accounts.ts';
import { FIVE_HOURS, paceOf, WEEK, type Used } from '../../../shared/allowance.ts';
import { standingOf, standingWords, type Standing } from '../../allowance/standing.ts';
import { tipOf } from '../../console/tip/tip.ts';
import { countOf, hour } from '../../ui/format.ts';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HOUR = 3600_000;

const STATE: Record<Account['state'], string> = { 'signed-in': 'Signed in', 'signed-out': 'Not signed in', gone: 'Its folder is gone', unknown: 'Not checked yet' };
/** The line under the name. */
export function stateOf(a: Account, going?: Waiting): string {
  if (going?.to === a.id && !a.inUse) {
    if (going.step === 'moving') return 'Moving';
    if (going.asked) return 'Waits for your answer';
    if (going.makers) return `Saving: ${countOf(going.makers, 'maker')} left`;
    if (going.programs) return `Saving: ${countOf(going.programs, 'program')} left`;
    return 'Saving';
  }
  return a.state === 'unknown' && a.looking ? 'Checking' : STATE[a.state];
}
/** What the strip at the foot adds to it. */
export function goingWords({ step, asked, makers }: Waiting): string | undefined {
  if (step === 'moving') return undefined;
  if (asked) return 'The director has a question for you. Answer it, then it switches.';
  return makers ? 'The makers save their work first. That takes five minutes at most.' : undefined;
}
/** A switch that did not come about: why, and what holds now. */
export function failedWords({ accounts, failed }: Accounts): string | undefined {
  const now = accounts.find((a) => a.inUse);
  return failed && `${failed}${now ? ` Still on ${now.name}.` : ''}`;
}

/** What the one key of an account does now. */
export type Deed = 'in-use' | 'cancel' | 'moving' | 'use' | 'sign-in' | 'gone';
export function deedOf(a: Account, going?: Waiting): Deed {
  if (a.inUse) return 'in-use';
  if (going?.to === a.id) return going.step === 'moving' ? 'moving' : 'cancel';
  return a.state === 'signed-out' ? 'sign-in' : a.state === 'gone' ? 'gone' : 'use';
}
export const DEED: Record<Deed, string> = { 'in-use': 'In use', cancel: 'Cancel', moving: 'Moving', use: 'Use', 'sign-in': 'Sign in', gone: 'Use' };

export interface Reading { name: string; /** of a hundred; missing while it is not known */ used?: number; /** how it stands to an even pace */ pace?: Standing; tip: string }
const resets = (at: number, now: number) => (at - now < 20 * HOUR ? hour(at) : `${DAYS[new Date(at).getDay()]} ${hour(at)}`);
function reading(name: string, used: Used | undefined, length: number, now: number, asked: boolean): Reading {
  if (!used) return { name, tip: tipOf(name, asked ? 'Asking' : 'Not known') };
  // A number whose time is over belongs to the time before: nothing is used of the new one.
  if (used.resets <= now) return { name, used: 0, tip: tipOf(name, ['Used', '0 %']) };
  const pace = paceOf(used, now, length);
  return { name, used: used.used, ...(pace ? { pace: standingOf(pace) } : {}), tip: tipOf(name, pace ? standingWords(pace) : ['Used', `${Math.round(used.used)} %`], ['Resets', resets(used.resets, now)]) };
}
export function readingsOf(a: Account, now: number): Reading[] {
  // The five hours begin with the first word said: while none run, nothing of them is used.
  const five = a.limits && !a.limits.five ? { used: 0, resets: 0 } : a.limits?.five;
  return [reading('5 hours', five, FIVE_HOURS, now, !!a.looking), reading('Week', a.limits, WEEK, now, !!a.looking)];
}

/** The plain answer about a folder; `good`: it can go on the list. */
export function answerOf({ answer, name }: Checked): { words: string; good: boolean } {
  switch (answer) {
    case 'found': return { words: 'Found, and signed in.', good: true };
    case 'signed-out': return { words: 'Found, but not signed in yet.', good: true };
    case 'missing': return { words: 'There is no such folder.', good: false };
    case 'not-claude': return { words: 'This is not a Claude Code folder.', good: false };
    case 'on-list': return { words: `It is on the list already: ${name ?? 'another account'}.`, good: false };
  }
}
/** "~/.claude-second" is called "Second" until they say otherwise. */
export function nameFrom(folder: string): string {
  const last = folder.trim().replace(/["']/g, '').split(/[\\/]/).filter(Boolean).at(-1) ?? '';
  const bare = last.replace(/^\.?claude/i, '').replace(/[-_.]+/g, ' ').trim();
  return bare && bare !== '~' ? bare[0].toUpperCase() + bare.slice(1) : '';
}

/** What the page of the accounts says. Pure. */
import type { Account, Accounts, Checked, Waiting } from '../../../shared/accounts.ts';
import { ofFive, ofWeek, type Gauge } from '../../allowance/gauges.ts';
import { tipOf } from '../../console/tip/tip.ts';
import { countOf } from '../../ui/format.ts';

const STATE: Record<Account['state'], string> = { 'signed-in': 'Signed in', 'signed-out': 'Signed out', gone: 'Folder missing', outside: 'Outside director', unknown: 'Not checked' };
/** The line under the name. */
export function stateOf(a: Account, going?: Waiting): string {
  if (going?.to === a.id && !a.inUse) {
    if (going.step === 'moving') return 'Switching…';
    if (going.asked) return 'Waiting for your answer';
    if (going.makers) return `Switching… ${countOf(going.makers, 'maker')} left`;
    if (going.programs) return `Switching… ${countOf(going.programs, 'program')} left`;
    return 'Switching…';
  }
  return a.state === 'unknown' && a.looking ? 'Checking…' : STATE[a.state];
}
/** What the strip at the foot adds to it. */
export function goingWords({ step, asked, makers }: Waiting): string | undefined {
  if (step === 'moving') return undefined;
  if (asked) return 'The director has a question for you.';
  return makers ? 'Makers are saving their work, up to 5 min.' : undefined;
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
export const DEED: Record<Deed, string> = { 'in-use': 'In use', cancel: 'Cancel', moving: '', use: 'Use this account', 'sign-in': 'Sign in', gone: 'Use this account' };

/** One from outside has none that we could know. */
export function readingsOf({ limits, outside }: Pick<Account, 'limits' | 'outside'>, now: number): Gauge[] {
  if (outside) return [];
  // The five hours begin with the first word said: while none run, nothing of them is used.
  const five = limits && !(limits.five && limits.five.resets > now) ? { name: '5 hours', used: 0, tip: tipOf('Five hours', 'Not started') } : ofFive(limits?.five, now);
  return [five, ofWeek(limits, now)];
}

/** The plain answer about a folder; `good`: it can go on the list. */
export function answerOf({ answer, name }: Checked): { words: string; good: boolean } {
  switch (answer) {
    case 'found': return { words: 'Signed in', good: true };
    case 'signed-out': return { words: 'Signed out', good: true };
    case 'missing': return { words: 'Folder not found', good: false };
    case 'not-claude': return { words: 'Not a Claude Code folder', good: false };
    case 'on-list': return { words: `Already added as ${name ?? 'another account'}`, good: false };
  }
}
/** "~/.claude-second" is called "Second" until they say otherwise. */
export function nameFrom(folder: string): string {
  const last = folder.trim().replace(/["']/g, '').split(/[\\/]/).filter(Boolean).at(-1) ?? '';
  const bare = last.replace(/^\.?claude/i, '').replace(/[-_.]+/g, ' ').trim();
  return bare && bare !== '~' ? bare[0].toUpperCase() + bare.slice(1) : '';
}

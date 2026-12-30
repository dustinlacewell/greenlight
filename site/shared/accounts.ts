/**
 * The Claude Code accounts the director can run on. An account is a name and the folder in which Claude Code keeps its
 * settings and its login. The site never opens a login: it only tells Claude Code which folder to use.
 *
 *   GET  /api/director/accounts                            -> Accounts   at once, with what is known; it begins to look where that is old
 *   POST /api/director/account-check    { folder }         -> Checked    some seconds
 *   POST /api/director/account-add      { name, folder }   -> Accounts
 *   POST /api/director/account-rename   { id, name }       -> Accounts
 *   POST /api/director/account-remove   { id }             -> Accounts   only leaves the list; its folder stays as it is
 *   POST /api/director/account-use      { id }             -> Accounts   waits by itself while something is in hand
 *   POST /api/director/account-stay     {}                 -> Accounts   takes a switch back that still waits
 *
 * No for an answer is 400 { error: "a plain sentence" }. A switch is told with the talk's own news: hand each new
 * `standing` to `accountsWith`. What the accounts have left comes only with a new GET: ask again while one has `looking`.
 */
import type { Allowance } from './allowance.ts';
import type { Standing } from './director.ts';

/** The login that Claude Code finds by itself. It is always there, first, and cannot be taken off. */
export const STANDARD = 'standard';
export const MOST_NAME = 40;

/** `gone`: its folder is not there any more. `unknown`: not asked yet, or no answer came. */
export type AccountState = 'signed-in' | 'signed-out' | 'gone' | 'unknown';
export interface Account {
  id: string;
  name: string;
  /** as it is shown, "~" for the home folder */
  folder: string;
  /** it cannot be taken off the list */
  fixed?: true;
  inUse: boolean;
  state: AccountState;
  /** where it is signed out: the one line the patron runs in a terminal of their own */
  command?: string;
  /** its own week and five hours; missing where it is not known, or it has none */
  limits?: Allowance;
  /** when they were asked for, in epoch milliseconds */
  limitsAt?: number;
  /** it is being asked now */
  looking?: true;
}
/** A switch that was chosen, and what it waits for. */
export interface Waiting {
  to: string;
  /** the end of the turn that runs */
  turn?: true;
  makers: number;
  /** programs the director left running */
  programs: number;
  /** a question to the patron is open */
  asked?: true;
}
export interface Accounts {
  accounts: Account[];
  waiting?: Waiting;
  /** why the last switch did not come about, in a plain sentence */
  failed?: string;
}
export interface Checked {
  answer: 'found' | 'signed-out' | 'missing' | 'not-claude' | 'on-list';
  /** cleaned, as it is shown */
  folder: string;
  command?: string;
  /** of the one on the list */
  name?: string;
}

/** What the director's program tells of it, as part of `Standing`. */
export interface AccountNews { /** in use */ id: string; waiting?: Waiting; failed?: string }

/** The same list as things stand now. Pure. */
export function accountsWith(known: Accounts, { account }: Pick<Standing, 'account'>): Accounts {
  if (!account) return known;
  const { id, waiting, failed } = account;
  return { accounts: known.accounts.map((a) => ({ ...a, inUse: a.id === id })), ...(waiting ? { waiting } : {}), ...(failed ? { failed } : {}) };
}

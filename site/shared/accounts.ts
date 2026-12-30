/**
 * The Claude Code accounts the director can run on. An account is a name and the folder in which Claude Code keeps its
 * settings and its login. The site never opens a login: it only tells Claude Code which folder to use.
 *
 *   GET  /api/director/accounts                            -> Accounts   at once, with what is known; it begins to look where that is old
 *   POST /api/director/account-check    { folder }         -> Checked    some seconds
 *   POST /api/director/account-add      { name, folder }   -> Accounts
 *   POST /api/director/account-add      { name, outside: { journal? } }   a director from outside; `journal`: a file
 *   POST /api/director/account-change   { id, name, journal? }   -> Accounts   `journal`: of one from outside; empty takes it away
 *   POST /api/director/account-remove   { id }             -> Accounts   only leaves the list; its folder stays as it is
 *   POST /api/director/account-use      { id }             -> Accounts   answers at once; the makers are wound down first
 *   POST /api/director/account-stay     {}                 -> Accounts   takes a switch back, until the move begins
 *
 * No for an answer is 400 { error: "a plain sentence" }. A switch is told with the talk's own news: hand each new
 * `standing` to `accountsWith`. What the accounts have left comes only with a new GET: ask again while one has `looking`.
 */
import type { Allowance } from '../../core/rules/pace.ts';
import type { Standing } from './director.ts';

/** The login that Claude Code finds by itself. It is always there, first, and cannot be taken off. */
export const STANDARD = 'standard';
export const MOST_NAME = 40;

/** `gone`: its folder is not there any more. `unknown`: not asked yet, or no answer came. `outside`: nobody can be asked. */
export type AccountState = 'outside' | 'signed-in' | 'signed-out' | 'gone' | 'unknown';
export interface Account {
  id: string;
  name: string;
  /** as it is shown, "~" for the home folder; empty for one from outside */
  folder: string;
  /** a director from outside: an agent in a program of its own (docs/formats/outside.md). `journal`: where that program writes down each call */
  outside?: { journal?: string };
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
/**
 * A switch on its way. `saving`: the makers save and end; it can still be taken back. `moving`: the talk goes over; too late.
 * It is done when `waiting` is gone and the other account is in use.
 */
export interface Waiting {
  to: string;
  step: 'saving' | 'moving';
  /** those still at work */
  makers: number;
  /** programs the director or a maker left running */
  programs: number;
  /** in epoch milliseconds: whatever maker still goes on then is stopped */
  until?: number;
  /** the director's own turn still runs */
  turn?: true;
  /** a question to the patron is open */
  asked?: true;
}
export interface Accounts {
  accounts: Account[];
  waiting?: Waiting;
  /** why the last switch did not come about, in a plain sentence. The account before it goes on */
  failed?: string;
  /** goes with every POST, in TOKEN_HEADER; only in the answer to the GET */
  token?: string;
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
  return { ...(known.token ? { token: known.token } : {}), accounts: known.accounts.map((a) => ({ ...a, inUse: a.id === id })), ...(waiting ? { waiting } : {}), ...(failed ? { failed } : {}) };
}

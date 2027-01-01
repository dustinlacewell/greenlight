/**
 * Who may talk to the director. Whoever can, can make programs run on this computer, so it is asked here once more,
 * after the door of the whole site (http/guard.ts) has said yes to Host and Origin. Pure.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export interface Caller {
  /** what is asked for: "the director", "the page of the peers" */
  door?: string;
  /** a change, not only reading */
  writes: boolean;
  /** this computer speaks to itself, by its own name, and no proxy stands between */
  home: boolean;
  /** the site asks for a password, and this one had it */
  password: boolean;
  /** it came through the login that stands before the site, and guard.ts found its token good */
  login: boolean;
  readonly: boolean;
  /** what the browser says of the page that asks: "same-origin", "same-site", "cross-site", "none", or nothing */
  from?: string;
  /** what came with it, and what it must be */
  token?: string;
  right: string;
}
const digest = (s: string) => createHash('sha256').update(s).digest();

/** Why not, or nothing. */
export function mayNot({ writes, home, password, login, readonly, from, token, right, door = 'the director' }: Caller): string | undefined {
  if (readonly) return `this site was started for reading only: ${door} is not here`;
  // Another program's page on this computer (localhost, another port) is "same-site", and not ours.
  if (from !== undefined && from !== 'same-origin' && from !== 'none') return 'asked for by another site';
  if (!home && !password && !login) return `${door} is only here for this computer itself, or behind a password or a login`;
  if (writes && (!token || !timingSafeEqual(digest(token), digest(right)))) return 'this page is from before the site was started again. Load it anew';
  return undefined;
}

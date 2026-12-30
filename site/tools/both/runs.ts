/** What one file of this folder holds: the calls that prove one command. `both.ts` finds it by the name of the command. */
import type { Production } from '../../../core/production.ts';

export interface Run {
  /** as one types it, without `greenlight` */
  typed: string[];
  env?: Record<string, string>;
  /** pages laid into both copies first, by their path; `null` takes one away */
  before?: Record<string, string | Uint8Array | null>;
  /** where the new one shall differ from the old one, and why. A difference that is not there any more is told, too. */
  wanted?: Partial<Record<'stdout' | 'stderr' | 'code' | 'files', string>>;
}
/** They run one after the other in the same two copies, so that a later one finds what an earlier one wrote. `p` is the copy of the new one, `now` the time of both. */
export type Runs = (p: Production, now: Date) => Run[];

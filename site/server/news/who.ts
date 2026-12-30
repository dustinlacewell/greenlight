/** Which job a maker does, by its own commands, and what the pages say of that job. Pure. */
import type { BoardRow } from '../../shared/types.ts';
import { jobIn, type Began } from '../at-work/makers.ts';

export interface Call { tool_name: string; tool_input: unknown }
/** as the maker's page of the feed holds it */
export interface Asleep { since: number; waits: string }

/** Longer than a sleeper is held, so that a begin line which is older is no sign of this step. */
const JUST = 3 * 60_000;
const CLOSED = ['taken', 'dropped', 'parked'];

const commandOf = ({ tool_input: given }: Call): string => {
  const command = (given as { command?: unknown } | null | undefined)?.command;
  return typeof command === 'string' ? command : '';
};

/**
 * The job that these steps of a maker name: `greenlight begin JOB`, as the list of who began holds it just now, or
 * `greenlight feed sleep JOB`, as its page holds it just now. A command that only speaks of one of them names nobody.
 */
export function namedBy(calls: Call[], began: Began[], asleepOf: (job: string) => Asleep | undefined, now: number): string | undefined {
  for (const command of calls.map(commandOf)) {
    const job = jobIn(command);
    if (job && began.some((b) => b.job === job && now - b.at < JUST)) return job;
    const sleeper = /\bgreenlight(?:\.exe)? feed sleep ([a-z0-9][a-z0-9-]*)/.exec(command)?.[1];
    const since = sleeper ? asleepOf(sleeper)?.since : undefined;
    if (since !== undefined && now - since < JUST) return sleeper;
  }
  return undefined;
}

export const departmentsOf = (job: string, began: Began[]): string[] => began.findLast((b) => b.job === job)?.departments ?? [];

/** The job itself is put away on the board. */
export const putAway = (job: string, rows: BoardRow[]): boolean => rows.some((r) => r.who === job && CLOSED.includes(r.stage));
/** Some job on these pieces still runs. A shot is closed when that ends. */
export const runs = (follows: string[], rows: BoardRow[]): boolean => rows.some((r) => follows.includes(r.scene) && !CLOSED.includes(r.stage));

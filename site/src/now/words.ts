/** What Now says of an effort, and the order it stands in. Pure. */
import type { EffortRow, EffortState, Hand } from '../../shared/effort.ts';
import { day, hour } from '../ui/format.ts';

export const STATE: Record<EffortState, string> = { you: 'Needs your word', working: 'Being worked on', next: 'Next', paused: 'Paused', done: 'Finished' };
const ORDER: EffortState[] = ['you', 'working', 'next', 'paused', 'done'];

export interface Group { state: EffortState; name: string; rows: EffortRow[] }

/** The groups that hold something, in their order; in each what moved last stands first, but Next keeps the order it was written in. */
export const groupsOf = (rows: EffortRow[]): Group[] => ORDER.map((state) => {
  const own = rows.filter((r) => r.state === state);
  return { state, name: STATE[state], rows: state === 'next' ? own : own.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)) };
}).filter((g) => g.rows.length > 0);

/** What opens where nothing is chosen: the first of the list. */
export const firstOf = (rows: EffortRow[]): EffortRow | undefined => groupsOf(rows)[0]?.rows[0];

/** When something last happened, short: the hour of today, the day of any other. */
export const lastAt = (ts: number | undefined, now = Date.now()): string => {
  if (!ts) return '';
  const name = day(ts, now);
  return name === 'Today' ? hour(ts) : name;
};

/** "about 4:05 AM", and once that hour has gone by, that it has. */
export const untilWords = (until: number | undefined, now: number): string | undefined =>
  (until === undefined ? undefined : until > now ? `Ready about ${hour(until)}` : `Was planned for ${hour(until)}, not finished yet`);

export const handWords = (h: Hand, now: number): string =>
  [`since ${lastAt(h.since, now)}`, h.until === undefined ? '' : h.until > now ? `until about ${hour(h.until)}` : `planned until ${hour(h.until)}`].filter(Boolean).join(', ');

/** "Wall maker", "Wall maker and Door maker", "Wall maker and 2 others" */
export const makersNamed = (hands: Pick<Hand, 'who'>[]): string => {
  const [first, ...rest] = [...new Set(hands.map((h) => h.who))];
  return rest.length === 0 ? (hands.length > 1 ? `${first} and ${hands.length - 1} more` : first) : rest.length === 1 ? `${first} and ${rest[0]}` : `${first} and ${rest.length} others`;
};

/** Where the board names nobody. */
export function nobody(row: EffortRow, now: number): string {
  const last = row.last && `The last word came from ${row.last.who === 'You' ? 'you' : row.last.who === 'Director' ? 'the director' : row.last.who} ${lastAt(row.last.ts, now) === 'Yesterday' ? 'yesterday' : `at ${lastAt(row.last.ts, now)}`}.`.replace(/at (?=\w{3},? \d)/, 'on ');
  return [row.state === 'working' ? 'The crew’s board names nobody for it right now.' : 'Nobody works on it right now.', last].filter(Boolean).join(' ');
}

export const messages = (n: number): string => (n === 1 ? '1 message' : `${n} messages`);

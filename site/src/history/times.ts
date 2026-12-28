/** The four parts of a day, and where in its rows each begins. Pure. */
import type { HistoryRow } from '../../shared/history.ts';

export const TIMES = ['Night', 'Morning', 'Afternoon', 'Evening'] as const;
export interface Time { name: (typeof TIMES)[number]; /** its first row; none where nothing happened then */ row?: string }

const SIX_HOURS = 6;
const timeOf = (ts: number): number => Math.floor(new Date(ts).getHours() / SIX_HOURS);
/** A row of which only the day is known stands where its picture was made, or first: it begins no part where another can. */
export const timesOf = (rows: Pick<HistoryRow, 'key' | 'ts' | 'hourless'>[]): Time[] => TIMES.map((name, i) => {
  const own = rows.filter((r) => timeOf(r.ts) === i);
  const row = (own.find((r) => !r.hourless) ?? own[0])?.key;
  return { name, ...(row ? { row } : {}) };
});

/** departments/production/open/hand-ins/DAY-TIME-JOB.json: a finished piece, with what was learned and won in making it (docs/formats/hand-ins.md). Pure. */
import { jsonText } from './json.ts';

export interface Changed { path: string; /** missing in older ones */ mark?: string; diff: string }
export interface HandIn {
  job: string;
  /** may have seconds */
  at: string;
  since: string;
  files: { path: string; mark: string }[];
  lookBack: string;
  backMark: string;
  learned: string;
  changed: Changed[];
  nothingNew: string;
  won?: { what: string; path: string }[];
  nothingWon?: string;
}
export const HAND_IN = { parse: (text: string): HandIn => JSON.parse(text) as HandIn, print: (h: HandIn): string => `${jsonText(h, { indent: 1 })}\n` };

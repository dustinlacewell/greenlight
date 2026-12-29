/**
 * What only some productions have, from the `site` part of the settings (docs/greenlight-json.md). What is not named
 * is not there: no door, no page and no word of it. Paths are inside the production. Pure.
 */
import { insidePath } from '../shared/folders.ts';

export interface Extras {
  /** the page that lists which films are on YouTube: from outside they are watched there, and no film is sent from here */
  youtube?: string;
  /** the folder that finished films are put into to be shown, whatever piece they are of (read/dailies.ts) */
  dailies?: string;
  /** folders from before the areas, laid out like them (shared/folders.ts) */
  older?: string[];
  /** the page where the crew writes down which option it bets the patron will choose (read/bets.ts) */
  bets?: string;
}

const path = (v: unknown): string | undefined => insidePath(v) || undefined;
const paths = (v: unknown): string[] | undefined => {
  const all = (Array.isArray(v) ? v : []).flatMap((x) => path(x) ?? []);
  return all.length ? all : undefined;
};

export const readExtras = (site: Record<string, unknown>): Extras => ({
  youtube: path(site['youtube']),
  dailies: path(site['dailies']),
  older: paths(site['older']),
  bets: path(site['bets']),
});

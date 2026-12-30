/**
 * What only some productions have, from the `site` part of the settings (docs/greenlight-json.md). What is not named
 * is not there: no door, no page and no word of it. Paths are inside the production. Pure.
 */
import type { Settings } from '../../core/formats/settings.ts';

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

/** `site`: checked already (shared/settings.ts). Empty stands for not there. */
export const readExtras = (site: NonNullable<Settings['site']>): Extras => ({
  youtube: site.youtube || undefined,
  dailies: site.dailies || undefined,
  older: site.older?.length ? site.older : undefined,
  bets: site.bets || undefined,
});

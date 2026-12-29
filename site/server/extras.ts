/**
 * What only some productions have, from the `site` part of the settings (docs/greenlight-json.md). What is not named
 * is not there: no door, no page and no word of it. Paths are inside the production. Pure.
 */
import { insidePath } from '../shared/folders.ts';

export interface Extras {
  /** the page that lists which films are on YouTube: from outside they are watched there, and no film is sent from here */
  youtube?: string;
}

const path = (v: unknown): string | undefined => insidePath(v) || undefined;

export const readExtras = (site: Record<string, unknown>): Extras => ({
  youtube: path(site['youtube']),
});

/** What the settings say about waking the director. Read anew each time, so it can be changed while the director runs, also by the director. */
import { readSettings, SettingsRefused } from '../../production.ts';
import { settingsOf } from '../settings.ts';

/** `refused`: the settings can't be used, and why: then nothing is asked for. */
export interface Wakes { hears: boolean; hour: string; refused?: string }

export function wakeSettings(root: string): Wakes {
  try {
    const { hears, hour } = readSettings(settingsOf(root), root).production;
    return { hears, hour };
  } catch (e) {
    if (!(e instanceof SettingsRefused)) throw e;
    return { hears: false, hour: '', refused: e.message };
  }
}

export const refusedWords = (why: string): string => `The settings can't be used, so neither the pages nor the hour wake the director until they are mended. ${why}`;

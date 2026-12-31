/** What the settings say about waking the director. Read anew each time, so it can be changed while the director runs, also by the director. */
import { readSettings } from '../../../../core/formats/settings.ts';
import { settingsOf } from '../settings.ts';

/** `refused`: the settings can't be used, and why: then nothing is asked for. */
export interface Wakes { hears: boolean; hour: string; refused?: string }

export function wakeSettings(root: string): Wakes {
  const read = readSettings(settingsOf(root));
  if ('refused' in read) return { hears: false, hour: '', refused: read.refused };
  const { hears = false, hour = '' } = read.settings.director ?? {};
  return { hears, hour };
}

export const refusedWords = (why: string): string => `The settings can't be used, so neither the pages nor the hour wake the director until they are mended. ${why}`;

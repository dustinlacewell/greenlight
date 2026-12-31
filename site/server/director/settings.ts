/** The settings file of a production as text, as it stands now. */
import { readFileSync } from 'node:fs';
import { settingsFile } from '../../../core/production.ts';

export const settingsOf = (root: string, env = process.env): string => {
  try { return readFileSync(settingsFile(root, env['GREENLIGHT_CONFIG']), 'utf8'); } catch { return ''; }
};

/** The settings file of a production as text, as it stands now. */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SETTINGS as FILE } from '../../../core/production.ts';

export const settingsOf = (root: string, env = process.env): string => {
  try { return readFileSync(env['GREENLIGHT_CONFIG'] ? resolve(env['GREENLIGHT_CONFIG']) : join(root, FILE), 'utf8'); } catch { return ''; }
};

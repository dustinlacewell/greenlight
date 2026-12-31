import { join } from 'node:path';
import { events } from '../../../core/formats/deliverable.ts';
import { deliverables, openProduction } from '../../../core/production.ts';
import { standOf } from '../../../core/rules/deliverable.ts';
import { read } from '../../../core/store/files.ts';

/** Somewhere a crew is called together, and neither paused nor finished. */
export function called(root: string): boolean {
  const p = openProduction(root, { config: process.env['GREENLIGHT_CONFIG'] });
  return deliverables(p).some(({ page }) => standOf(events(read(join(p.root, page)))).state === 'open');
}

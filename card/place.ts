/** Where a line lies, and by which address its turn is held.   node place.ts NAME      tells it to the client in Python */
import { createHash } from 'node:crypto';
import { mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { at, findProduction, type Production } from '../core/production.ts';
import { queueOf } from './settings.ts';

/** `config`: the page where `queue.share` is read again and again. The seats have the same address, with `-seat-0` and so on behind it. */
export interface Place { name: string; folder: string; address: string; config: string; seats: number; share: number }

export function placeOf(production: Production, name = 'card'): Place {
  const typed = at(production, production.pages.own, 'queue', name), { seats, share } = queueOf(production);
  for (const tickets of ['tickets', 'seats']) mkdirSync(join(typed, tickets), { recursive: true });
  const folder = realpathSync.native(typed);
  return { name, folder, address: addressOf(folder), config: production.config, seats, share };
}

/** The same folder has the same address, however it was typed. A name that begins with a nought is a socket without a file; only Linux has these. */
function addressOf(folder: string): string {
  const [windows, linux] = [process.platform === 'win32', process.platform === 'linux'];
  const name = `greenlight-${createHash('sha1').update(windows ? folder.toLowerCase() : folder).digest('hex')}`;
  return windows ? `\\\\.\\pipe\\${name}` : linux ? `\0${name}` : join(tmpdir(), name);
}

/** Set for what runs inside a turn: `folder|ticket`; for what sits on a seat: the folder; and for the client in Python: the place. */
export const [HOLDS, SITS, LINE] = ['GREENLIGHT_HOLDS', 'GREENLIGHT_SEAT', 'GREENLIGHT_LINE'];
/** What a job that takes its own turns is called, how it stands in the line, and since when. SAID: `--quick`, for who can't type it. */
export const [WHO, WHAT, CLASS, CAME, SAID] = ['GREENLIGHT_WHO', 'GREENLIGHT_WHAT', 'GREENLIGHT_CLASS', 'GREENLIGHT_CAME', 'GREENLIGHT_QUICK'];

if (import.meta.main) process.stdout.write(JSON.stringify(placeOf(findProduction(), process.argv[2])));

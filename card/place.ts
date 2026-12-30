/** Where a line lies, and by which address its broker is reached. */
import { createHash } from 'node:crypto';
import { mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { at, type Production } from '../core/production.ts';
import { queueOf } from './settings.ts';

/** `oldLock`: what programs outside the line take. `settings`: the page `queue.*` is read from again and again, below `root`. */
export interface Place { name: string; folder: string; address: string; root: string; config: string; oldLock?: string; /** seconds a broker stays that nobody needs */ linger?: number }

export function placeOf(production: Production, name = 'card'): Place {
  const folder = at(production, production.pages.own, 'queue', name), { old_lock: oldLock } = queueOf(production);
  mkdirSync(folder, { recursive: true });
  return {
    name, folder: realpathSync.native(folder), address: addressOf(realpathSync.native(folder)), root: production.root, config: production.config,
    oldLock: name === 'card' && oldLock ? at(production, oldLock) : undefined,
    linger: Number(process.env['GREENLIGHT_LINGER']) || undefined,
  };
}

/** The same folder has the same address, however it was typed. A name that begins with a nought is a socket without a file; only Linux has these. */
export function addressOf(folder: string): string {
  const [windows, linux] = [process.platform === 'win32', process.platform === 'linux'];
  const name = `greenlight-${createHash('sha1').update(windows ? folder.toLowerCase() : folder).digest('hex')}`;
  return windows ? `\\\\.\\pipe\\${name}` : linux ? `\0${name}` : join(tmpdir(), `${name}.sock`);
}

/** Set for what runs inside a turn: `folder|ticket`. */
export const HOLDS = 'GREENLIGHT_HOLDS';
/** Set for a job that sits on a seat: the folder of its line. */
export const SITS = 'GREENLIGHT_SEAT';
/** The command that sent the job, as a `Program`. */
export const SENDER = 'GREENLIGHT_SENDER';
/** For the client in Python: the place, and how to start its broker. */
export const LINE = 'GREENLIGHT_LINE';
/** What a job that takes its own turns is called, and since when it counts as waiting. */
export const [WHO, WHAT, CAME, SAID, BEHIND] = ['GREENLIGHT_WHO', 'GREENLIGHT_WHAT', 'GREENLIGHT_CAME', 'GREENLIGHT_QUICK', 'GREENLIGHT_BEHIND'];

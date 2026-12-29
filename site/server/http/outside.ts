/**
 * The way in from outside: a tunnel to this machine, with a login before it. The three settings stand in the environment
 * or in a file of their own, never in the production: greenlight.json is read by everybody who has the film.
 */
import { readFileSync } from 'node:fs';
import type { IncomingHttpHeaders } from 'node:http';
import { atHome } from '../../shared/home.ts';
import { certsOfCloudflare, refusal, type Login } from './access.ts';

/** `host`: the name the site has outside. */
export interface Outside extends Login { host: string }
type Env = Record<string, string | undefined>;

const SHAPES = { host: /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, team: /^[a-z0-9-]+$/, aud: /^[\w-]+$/ };
type Name = keyof typeof SHAPES;
const NAMES = Object.keys(SHAPES) as Name[];

function fileOf(path: string): Record<string, unknown> {
  let all: unknown;
  try { all = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')); } catch { all = undefined; }
  if (!all || typeof all !== 'object' || Array.isArray(all)) throw new Error('GREENLIGHT_OUTSIDE names a file that could not be read: it must hold {"host": …, "team": …, "aud": …}');
  return all as Record<string, unknown>;
}

/** Nothing where no login is set. A setting that is missing or misshapen stops the start: a door half made is no door. */
export function outsideOf(env: Env): Outside | undefined {
  const file = env['GREENLIGHT_OUTSIDE'] ? fileOf(env['GREENLIGHT_OUTSIDE']) : undefined;
  const own = (name: Name) => env[`GREENLIGHT_OUTSIDE_${name.toUpperCase()}`];
  if (!file && !NAMES.some(own)) return;
  const said = (name: Name): string => {
    const value = String(own(name) || file?.[name] || '').trim();
    const right = name === 'aud' ? value : value.toLowerCase();
    if (!SHAPES[name].test(right) || (name === 'host' && atHome(right))) throw new Error(`the login needs "${name}" (GREENLIGHT_OUTSIDE_${name.toUpperCase()}, or in the file that GREENLIGHT_OUTSIDE names)`);
    return right;
  };
  return { host: said('host'), team: said('team'), aud: said('aud'), keys: certsOfCloudflare() };
}

/** Nothing: they may enter. Else why not. */
export function mayEnter(h: IncomingHttpHeaders, outside: Outside): Promise<string | undefined> {
  const token = h['cf-access-jwt-assertion'];
  return refusal(Array.isArray(token) ? undefined : token, outside);
}

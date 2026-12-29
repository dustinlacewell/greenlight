/**
 * Who may speak to the server. Without a password: this machine alone, by its own name, and, where a login stands before
 * the site (outside.ts), whoever comes through it. With a password: everybody who has it, from everywhere, and nobody
 * else, not even from here.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { HOME } from '../../shared/home.ts';
import { mayEnter, outsideOf, type Outside } from './outside.ts';

export interface Door { port: number; password?: string; outside?: Outside }
export type Verdict = { ok: true } | { ok: false; why: string; status: 401 | 403 };

export const LOCAL = '127.0.0.1';
const LEAST = 12;

/** Where the server listens, told by the environment. It opens to others only with a password. */
export function doorOf(env: Record<string, string | undefined>, port: number): Door & { host: string } {
  const password = env['GREENLIGHT_PASSWORD'] || undefined;
  const host = env['GREENLIGHT_HOST'] || LOCAL;
  if (password && password.length < LEAST) throw new Error(`GREENLIGHT_PASSWORD is too short: it needs ${LEAST} signs at least`);
  if (!password && ![LOCAL, 'localhost', '::1'].includes(host)) throw new Error('GREENLIGHT_HOST opens the site to others: set GREENLIGHT_PASSWORD as well');
  const outside = outsideOf(env);
  if (password && outside) throw new Error('the site opens with a password or with a login, not with both: take GREENLIGHT_PASSWORD or the settings of the login away');
  return { port, host, ...(password ? { password } : {}), ...(outside ? { outside } : {}) };
}

const no = (why: string, status: 401 | 403 = 403): Verdict => ({ ok: false, why, status });
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const digest = (s: string) => createHash('sha256').update(s).digest();

/** The password as the browser sends it; the name beside it may be any. */
function given(header: string | undefined): string | undefined {
  const code = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header ?? '')?.[1];
  const pair = code && Buffer.from(code, 'base64').toString('utf8');
  return pair ? pair.slice(pair.indexOf(':') + 1) : undefined;
}

/** Headers only a proxy adds, and the cookie of the login: such a request came from elsewhere, whatever Host it names. */
const PROXY = /^(cf-|x-forwarded|x-original-|x-real-ip$|x-client-ip$|true-client-ip$|forwarded$|via$|cdn-loop$)/;
const proxied = (h: IncomingHttpHeaders) => Object.keys(h).some((k) => PROXY.test(k)) || /(^|;\s*)CF_Authorization=/i.test(h.cookie ?? '');

const named = (h: IncomingHttpHeaders, port: number) => HOME.some((name) => (h.host ?? '').toLowerCase() === `${name}:${port}`);

/**
 * Whether this machine speaks to itself: the line comes from here, the Host is one of its own names, and nothing says
 * that a proxy handed it on. All three, for a tunnel's line comes from here too. The name it has outside is never one of these.
 */
export const fromHere = (h: IncomingHttpHeaders, port: number, address: string | undefined): boolean =>
  /^(::ffff:)?127\.|^::1$/.test(address ?? '') && named(h, port) && !proxied(h);

/** The one check before every address of the site: nothing is looked up, sent or done before it has said yes. */
export async function admit(method: string, h: IncomingHttpHeaders, door: Door, address: string | undefined): Promise<Verdict> {
  const host = (h.host ?? '').toLowerCase();
  const here = fromHere(h, door.port, address);
  const away = door.password || here ? undefined : door.outside;
  // A tunnel may give the request a local name: it is one from outside all the same.
  const known = door.password || here || (away && (host === away.host || (proxied(h) && named(h, door.port))));
  if (!known) return no('foreign Host');
  const origin = one(h.origin);
  const own = away ? [`https://${away.host}`] : [`http://${host}`, `https://${host}`];
  if (origin !== undefined && !own.includes(origin.toLowerCase())) return no('foreign Origin');
  if (method !== 'GET' && method !== 'HEAD') {
    if (origin === undefined) return no('a change needs an Origin');
    if (!String(h['content-type'] ?? '').startsWith('application/json')) return no('a change is sent as JSON');
  }
  if (h['sec-fetch-site'] === 'cross-site' && h['sec-fetch-mode'] !== 'navigate') return no('asked for by another site');
  if (door.password) {
    const said = given(h.authorization);
    if (said === undefined || !timingSafeEqual(digest(said), digest(door.password))) return no('the password is needed', 401);
  }
  const why = away && await mayEnter(h, away);
  return why ? no(why) : { ok: true };
}

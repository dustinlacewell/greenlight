/**
 * Who may speak to the server. Without a password: this machine alone, by its own name. With one: everybody who has it,
 * from everywhere, and nobody else, not even from here.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { HOME } from '../../shared/home.ts';

export interface Door { port: number; password?: string }
export type Verdict = { ok: true } | { ok: false; why: string; status: 401 | 403 };

export const LOCAL = '127.0.0.1';
const LEAST = 12;

/** Where the server listens, told by the environment. It opens to others only with a password. */
export function doorOf(env: Record<string, string | undefined>, port: number): Door & { host: string } {
  const password = env['GREENLIGHT_PASSWORD'] || undefined;
  const host = env['GREENLIGHT_HOST'] || LOCAL;
  if (password && password.length < LEAST) throw new Error(`GREENLIGHT_PASSWORD is too short: it needs ${LEAST} signs at least`);
  if (!password && ![LOCAL, 'localhost', '::1'].includes(host)) throw new Error('GREENLIGHT_HOST opens the site to others: set GREENLIGHT_PASSWORD as well');
  return { port, host, ...(password ? { password } : {}) };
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

/** Headers only a proxy adds: such a request came from elsewhere, whatever Host it names. */
const proxied = (h: IncomingHttpHeaders) => Object.keys(h).some((k) => /^(x-forwarded-|x-real-ip$|forwarded$|via$|cdn-loop$)/.test(k));

const named = (h: IncomingHttpHeaders, port: number) => HOME.some((name) => (h.host ?? '').toLowerCase() === `${name}:${port}`);

/** Whether this machine speaks to itself. `address` is the other end of the line: a Host alone is only a claim. */
export const fromHere = (h: IncomingHttpHeaders, port: number, address: string | undefined): boolean =>
  /^(::ffff:)?127\.|^::1$/.test(address ?? '') && named(h, port) && !proxied(h);

export function admit(method: string, h: IncomingHttpHeaders, door: Door): Verdict {
  const host = (h.host ?? '').toLowerCase();
  if (!door.password && (proxied(h) || !named(h, door.port))) return no('foreign Host');
  const origin = one(h.origin);
  if (origin !== undefined && ![`http://${host}`, `https://${host}`].includes(origin.toLowerCase())) return no('foreign Origin');
  if (method !== 'GET' && method !== 'HEAD') {
    if (origin === undefined) return no('a change needs an Origin');
    if (!String(h['content-type'] ?? '').startsWith('application/json')) return no('a change is sent as JSON');
  }
  if (h['sec-fetch-site'] === 'cross-site' && h['sec-fetch-mode'] !== 'navigate') return no('asked for by another site');
  if (door.password) {
    const said = given(h.authorization);
    if (said === undefined || !timingSafeEqual(digest(said), digest(door.password))) return no('the password is needed', 401);
  }
  return { ok: true };
}

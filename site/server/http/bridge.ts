/**
 * The doors for a bridge that carries words between this site and a director from outside: /api/outside/… It looks for
 * something new without the director spending a turn on it (docs/formats/outside.md). They ask for no login, so they are
 * open only to programs on this machine: never to a browser, and never to what a tunnel hands on.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Mail } from '../../../core/formats/outside.ts';
import { Refused } from '../../../core/refused.ts';
import { readInUse, readList } from '../accounts/file.ts';
import { production } from '../production.ts';
import { mailbox, sayFromOutside, wasAsked } from '../write/outside.ts';
import { body } from './api.ts';
import { fromHere, type Door } from './guard.ts';
import * as send from './send.ts';

const PATH = '/api/outside/';
export const isBridge = (path: string): boolean => path.startsWith(PATH);
const [NOTES, MOST_NOTES] = [50, 200];

/** Why not, or nothing. */
export function mayNotPass(req: Pick<IncomingMessage, 'method' | 'headers' | 'socket'>, door: Door): string | undefined {
  const { headers: h, method } = req;
  if (door.password) return 'the site asks for a password, and this door has none';
  if (!fromHere(h, door.port, req.socket.remoteAddress) || !/^(127\.0\.0\.1|localhost):/i.test(h.host ?? '')) return 'only for programs on this computer';
  if (h.origin !== undefined || h['sec-fetch-site'] !== undefined) return 'not for a browser';
  if (method !== 'GET' && method !== 'POST') return 'no such door';
  if (method === 'POST' && !/^application\/json\s*(;|$)/i.test(h['content-type'] ?? '')) return 'a message is sent as JSON';
  return undefined;
}

const whole = (v: string | null, other: number): number => {
  if (v === null) return other;
  if (!/^\d{1,15}$/.test(v)) throw new Refused('after and limit are whole numbers');
  return +v;
};

const note = (root: string) => ({ n, at, words, by, on, pictures }: Mail): object => ({
  id: n, at: new Date(at).toISOString(), by: by ? production.patron : 'the site', text: words,
  ...(on?.thing ? { about: on.thing } : {}), ...(on?.file ? { file: join(root, on.file) } : {}), ...(on?.second === undefined ? {} : { second: on.second }),
  ...(pictures ? { attachments: pictures.map((p) => join(root, p)) } : {}),
});
/** Reading says only that it is awake: a call of `greenlight talk` or an answer says that something was read. */
function notes(root: string, after: number, limit: number): object {
  if (readInUse(root).outside && !production.readonly) wasAsked(root);
  const newer = mailbox(root).mail().filter((one) => one.n > after);
  const now = newer.slice(0, Math.min(Math.max(limit, 1), MOST_NOTES));
  return { notes: now.map(note(root)), more: newer.length > now.length };
}

/** `waits`: what the patron wrote and it did not name as read, for the bridge to say beneath whatever it answers. The hour and the like can wait. */
function newest(root: string): object {
  const box = mailbox(root);
  const { got } = box.sign();
  const theirs = readInUse(root).outside ? box.mail().filter((one) => one.n > got && one.by === 'patron') : [];
  return { latest: box.latest(), ...(theirs.length ? { waits: { count: theirs.length, since: new Date(theirs[0].at).toISOString(), after: got } } : {}) };
}

async function say(root: string, data: any): Promise<object> {
  if (production.readonly) throw new Refused('Nothing was sent: nothing may be changed here');
  const { id, outside } = readInUse(root);
  if (!outside) throw new Refused(`Nothing was sent: Claude Code directs now, with the account "${readList(root).find((a) => a.id === id)?.name ?? 'Standard'}". ${production.patron[0].toUpperCase()}${production.patron.slice(1)} chooses who directs in the site's settings`);
  const { text = '', files, reply_to: to } = data ?? {};
  const named = files ?? [];
  if (typeof text !== 'string' || !Array.isArray(named) || !named.every((f) => typeof f === 'string' && f && !f.includes('\0'))) throw new Refused('Nothing was sent: a message has a text and a list of files');
  if (to !== undefined && to !== null && !(Number.isSafeInteger(to) && to >= 0)) throw new Refused('Nothing was sent: reply_to is the number of a note');
  return sayFromOutside(root, { text, files: named, ...(to ? { replyTo: to } : {}) });
}

export async function bridge(req: IncomingMessage, res: ServerResponse, url: URL, root: string, door: Door): Promise<void> {
  const why = mayNotPass(req, door);
  if (why) return void send.json(req, res, { error: `refused: ${why}` }, 403);
  const what = `${req.method} ${url.pathname.slice(PATH.length)}`;
  const asked = url.searchParams;
  try {
    if (what === 'GET latest') return void send.json(req, res, newest(root));
    if (what === 'GET notes') return void send.json(req, res, notes(root, whole(asked.get('after'), 0), whole(asked.get('limit'), NOTES)));
    if (what === 'POST messages') return void send.json(req, res, await say(root, await body(req, 200_000)));
    send.json(req, res, { error: 'no such door' }, 404);
  } catch (e) {
    const refused = e instanceof Refused;
    if (!refused) console.error('the bridge of a director from outside:', (e as Error).message);
    send.json(req, res, { error: refused ? e.message : 'something went wrong on the server' }, refused ? 400 : 500);
  }
}

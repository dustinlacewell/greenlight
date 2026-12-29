/** The doors of the talk with the director: /api/director/… Who may pass stands in director/may.ts. */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { MOST_WORDS, TOKEN_HEADER, type News, type Point } from '../../shared/director.ts';
import { DIR, ID } from '../../shared/folders.ts';
import { claude } from '../director/claude.ts';
import { director, type Director } from '../director/director.ts';
import { keptIn, placeIn, talkFile, talkIn } from '../director/keep.ts';
import { mayNot } from '../director/may.ts';
import type { MomentOf } from '../director/moment.ts';
import type { Runner } from '../director/runner.ts';
import { pageOf } from '../director/talk.ts';
import { instructions } from '../director/who.ts';
import { production } from '../production.ts';
import { clockText } from '../write/notes.ts';
import { Refused } from '../write/ops.ts';
import { layPictures } from '../write/pictures.ts';
import { body } from './api.ts';
import { inside } from './safe.ts';
import * as send from './send.ts';

const PATH = '/api/director/';
export const isDirectors = (path: string): boolean => path.startsWith(PATH);
/** so many messages come with the page, and so many more each time they ask for older ones */
const PAGE = 120;
const BEAT = 25_000;
const isName = (v: unknown): v is string => typeof v === 'string' && /^m-[0-9a-f]{12}$/.test(v);

export interface Visitor { home: boolean; password: boolean }

/** What they point at, each part looked at before it is believed. */
function pointOf(root: string, v: unknown): Point | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const { thing, file, second } = v as Record<string, unknown>;
  if (thing !== undefined && (typeof thing !== 'string' || !ID.test(thing))) throw new Refused('that is not the name of a thing');
  if (file !== undefined && (typeof file !== 'string' || /[\r\n`]/.test(file) || !inside(root, file) || !existsSync(inside(root, file)!))) throw new Refused('that picture or film is not there');
  if (second !== undefined && (typeof second !== 'number' || !Number.isFinite(second) || second < 0)) throw new Refused('that is not a moment of a film');
  const point = { ...(thing ? { thing } : {}), ...(file ? { file } : {}), ...(second === undefined ? {} : { second: Math.round(second * 1000) / 1000 }) } as Point;
  return Object.keys(point).length ? point : undefined;
}

export function directorDoor(root: string, moment?: MomentOf, runner: Runner = claude) {
  /** One for each start of the site: a page that has it was given it by this very server. */
  const token = randomBytes(32).toString('hex');
  const lines = new Set<ServerResponse>();
  let where = '';
  let one: Director | undefined;
  /** Made when it is first needed, once the production's settings are read. */
  const his = (): Director => (one ??= director({
    root, runner, moment, talk: talkIn(root), kept: keptIn(root), place: placeIn(root, where, token.slice(0, 12)), model: production.model, neverAsks: !production.asks, file: talkFile(),
    instructions: () => instructions(root, { patron: production.patron, talk: talkFile(), vision: DIR.vision, reads: production.reads, asks: production.asks }),
  }));

  function listen(res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    const put = (news: News) => void res.write(`data: ${JSON.stringify(news)}\n\n`);
    const { standing, stop } = his().listen(put);
    const { said, earlier } = pageOf(his().read(), PAGE);
    put({ token, standing, said, earlier, whole: true });
    const beat = setInterval(() => res.write(': still here\n\n'), BEAT);
    lines.add(res);
    res.on('close', () => { clearInterval(beat); stop(); lines.delete(res); });
  }
  function say(data: any): object {
    const words = typeof data.words === 'string' ? data.words.trim() : '';
    if (words.length > MOST_WORDS) throw new Refused('that is too long for one message');
    if (!isName(data.id)) throw new Refused('a message has an id');
    const taken = his().taken();
    if (taken) throw new Refused(taken);
    const on = pointOf(root, data.on);
    const pictures = layPictures(root, on?.thing ?? 'film', clockText(new Date()), data.pictures);
    if (!words && !pictures.length) throw new Refused('the message is empty');
    return { said: his().say(words, { id: data.id, ...(pictures.length ? { pictures } : {}), ...(on ? { on } : {}) }) };
  }
  async function change(what: string, data: any): Promise<object> {
    if (what === 'say') return say(data);
    if (what === 'answer') {
      if (!isName(data.id) || typeof data.yes !== 'boolean' || (data.forGood !== undefined && typeof data.forGood !== 'boolean')) throw new Refused('that is not an answer');
      if (!his().answer(data.id, data.yes, data.forGood)) throw new Refused('this question is not open any more');
      return {};
    }
    if (what === 'stop') await his().stop();
    else if (what === 'stop-one') await his().stopOne(String(data.id ?? ''));
    else if (what === 'again') his().again();
    else throw new Refused('no such door');
    return {};
  }
  return {
    token,
    /** `address`: where this site answers, told to another site that wants the same director. */
    begin(address: string): void {
      where = address;
      if (!production.readonly) his().wake();
    },
    end(): void { one?.end(); for (const res of lines) res.end(); },
    async handle(req: IncomingMessage, res: ServerResponse, url: URL, { home, password }: Visitor): Promise<void> {
      const [writes, given, from] = [req.method === 'POST', req.headers[TOKEN_HEADER], req.headers['sec-fetch-site']];
      const why = mayNot({ writes, home, password, readonly: production.readonly, from: from as string | undefined, token: given as string | undefined, right: token });
      if (why) return void send.json(req, res, { error: `refused: ${why}` }, 403);
      const what = url.pathname.slice(PATH.length);
      try {
        if (writes) return void send.json(req, res, await change(what, await body(req, 200_000)));
        if (what === 'events') return listen(res);
        if (what === 'earlier') return void send.json(req, res, pageOf(his().read(), PAGE, url.searchParams.get('before') ?? undefined));
        send.json(req, res, { error: 'no such door' }, 404);
      } catch (e) {
        const refused = e instanceof Refused;
        if (!refused) console.error('the talk with the director:', (e as Error).message);
        send.json(req, res, { error: refused ? e.message : 'something went wrong on the server' }, refused ? 400 : 500);
      }
    },
  };
}
export type DirectorDoor = ReturnType<typeof directorDoor>;

/** The doors of the talk with the director: /api/director/… Who may pass stands in director/may.ts. */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { MOST_WORDS, TOKEN_HEADER, type News, type Point, type Standing } from '../../shared/director.ts';
import type { Accounts } from '../../shared/accounts.ts';
import { ID } from '../../shared/folders.ts';
import { accountsOf } from '../accounts/accounts.ts';
import { askAccount } from '../accounts/ask.ts';
import { inUseOf, readInUse } from '../accounts/file.ts';
import { modelsWith, type Models } from '../../shared/models.ts';
import { askModels } from '../director/ask-models.ts';
import { pairIn } from '../director/grid.ts';
import { modelList } from '../director/models.ts';
import { pairFile } from '../director/pair.ts';
import { farDirector } from '../director/far.ts';
import { talkIn } from '../director/keep.ts';
import type { Talker } from '../director/link.ts';
import { mayNot } from '../director/may.ts';
import { wayTo } from '../director/start.ts';
import { chosenIn, isWindow } from '../director/size.ts';
import { stepsIn, stepsOf } from '../director/steps-file.ts';
import { pageOf } from '../director/talk.ts';
import { atWorkIn } from '../at-work/now.ts';
import { changePlans, plansCan } from '../planned/store.ts';
import { production } from '../production.ts';
import { clockText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';
import { layPictures } from '../write/pictures.ts';
import { body } from './api.ts';
import { inside } from '../base/inside.ts';
import { CACHE } from './cache.ts';
import * as send from './send.ts';

const PATH = '/api/director/';
export const isDirectors = (path: string): boolean => path.startsWith(PATH);
/** so many messages come with the page, and so many more each time they ask for older ones */
const PAGE = 120;
const BEAT = 25_000;
/** so often it is looked whether a director that must be there is there */
const LOOK = 60_000;
const isName = (v: unknown): v is string => typeof v === 'string' && /^m-[0-9a-f]{12}$/.test(v);

export interface Visitor { home: boolean; password: boolean; login: boolean }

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

/** The director's program can be older than this site, until it has nothing in hand and makes room. */
export async function newer(asked: void | Promise<void>): Promise<void> {
  try { await asked; } catch (e) {
    throw /does not know/.test((e as Error).message) ? new Refused("the director's program is still an older one that cannot do this. It is exchanged as soon as nothing is in hand") : e;
  }
}

interface Asks { models: typeof askModels; account: typeof askAccount }
export function directorDoor(root: string, one: Talker = farDirector(wayTo(root)), { models: askThem = askModels, account: askOne = askAccount }: Partial<Asks> = {}) {
  /** One for each start of the site: a page that has it was given it by this very server. */
  const token = randomBytes(32).toString('hex');
  const lines = new Set<ServerResponse>();
  const talk = talkIn(root);
  const steps = stepsIn(root);
  const panel = atWorkIn(root, steps);
  const now = (): Standing => { const { standing, stop } = one.listen(() => {}); stop(); return standing; };
  /** Messages, and what was done under each of them. */
  function pageWith(before?: string): Pick<News, 'said' | 'earlier' | 'steps'> {
    const page = pageOf(talk.read(), PAGE, before);
    const theirs = stepsOf(steps.all(), page.said, !page.earlier);
    return { ...page, ...(theirs.length ? { steps: theirs } : {}) };
  }
  const list = modelList({ root, ask: (window) => askThem(root, window, readInUse(root).folder), window: chosenIn(root).read, account: () => readInUse(root).id });
  const accounts = accountsOf({ root, ask: (folder) => askOne(root, folder) });
  /** What was chosen stands on this disk, also where nobody is there to tell it. */
  const models = async (): Promise<Models> => modelsWith({ ...(production.readonly || readInUse(root).outside ? { models: [], efforts: [] } : await list()), chosen: pairFile(root).read().chosen }, now());
  async function changeAccounts(what: string, data: any): Promise<Accounts | object> {
    if (production.readonly) throw new Refused('nothing may be changed here');
    if (what === 'check') return accounts.check(data.folder);
    if (what === 'add' && data.outside) accounts.addOutside(data.name, data.outside.journal);
    else if (what === 'add') accounts.add(data.name, data.folder);
    else if (what === 'rename') accounts.rename(data.id, data.name);
    else if (what === 'remove') accounts.remove(data.id, now());
    else if (what === 'use') {
      const { id, folder, outside } = inUseOf(accounts.ready(data.id));
      let goes = true;
      await newer((async () => { goes = await one.useAccount(id, folder, outside); })());
      if (!goes) throw new Refused('the talk is moving already');
    } else if (what === 'stay') {
      let stays = true;
      await newer((async () => { stays = await one.stayOnAccount(); })());
      if (!stays) throw new Refused('the talk is moving already, it is too late');
    } else throw new Refused('no such door');
    return accounts.all(now());
  }
  let watch: ReturnType<typeof setInterval> | undefined;

  function listen(res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    const put = (news: News) => void res.write(`data: ${JSON.stringify(news.whole ? { token, ...news, ...pageWith() } : news)}\n\n`);
    const { standing, stop } = one.listen(put);
    put({ standing, whole: true });
    const beat = setInterval(() => res.write(': still here\n\n'), BEAT);
    lines.add(res);
    res.on('close', () => { clearInterval(beat); stop(); lines.delete(res); });
  }
  async function say(data: any): Promise<object> {
    const words = typeof data.words === 'string' ? data.words.trim() : '';
    if (words.length > MOST_WORDS) throw new Refused('that is too long for one message');
    if (!isName(data.id)) throw new Refused('a message has an id');
    if (data.to !== undefined && !isName(data.to)) throw new Refused('that is not a message one can reply to');
    const on = pointOf(root, data.on);
    const pictures = layPictures(root, on?.thing ?? 'film', clockText(new Date()), data.pictures);
    if (!words && !pictures.length) throw new Refused('the message is empty');
    return { said: await one.say(words, { id: data.id, ...(pictures.length ? { pictures } : {}), ...(on ? { on } : {}), ...(data.to ? { to: data.to } : {}) }) };
  }
  async function change(what: string, data: any): Promise<object> {
    if (what === 'say') return say(data);
    if (what.startsWith('plan-') && plansCan(what.slice(5))) return { planned: await changePlans(root, what.slice(5), data) };
    if (what === 'answer') {
      if (!isName(data.id) || typeof data.yes !== 'boolean' || (data.forGood !== undefined && typeof data.forGood !== 'boolean')) throw new Refused('that is not an answer');
      if (!await one.answer(data.id, data.yes, data.forGood)) throw new Refused('this question is not open any more');
      return {};
    }
    if (what.startsWith('account-')) return changeAccounts(what.slice(8), data);
    if (what === 'model') {
      const pair = pairIn(await models(), data, now().size?.used);
      if ('no' in pair) throw new Refused(pair.no);
      await newer(one.choose(pair));
      return models();
    }
    if (what === 'stop') await one.stop();
    else if (what === 'stop-one') await one.stopOne(String(data.id ?? ''));
    else if (what === 'again') await one.again();
    else if (what === 'compact') await newer(one.compact());
    else if (what === 'compact-at') {
      if (!isWindow(data.tokens, now().size?.most)) throw new Refused('that is not a size the memory can have');
      await newer(one.compactAt(data.tokens));
    }
    else throw new Refused('no such door');
    return {};
  }
  return {
    token,
    /** The director's program is looked for, and started where work was cut off. */
    begin(): void {
      if (production.readonly) return;
      one.wake();
      watch ??= setInterval(() => one.wake(), LOOK);
    },
    /** The director is at work, or a maker of it is. */
    works: (): boolean => { const { state, atWork } = now(); return state === 'working' || atWork.length > 0; },
    end(): void { clearInterval(watch); one.end(); for (const res of lines) res.end(); },
    async handle(req: IncomingMessage, res: ServerResponse, url: URL, { home, password, login }: Visitor): Promise<void> {
      const [writes, given, from] = [req.method === 'POST', req.headers[TOKEN_HEADER], req.headers['sec-fetch-site']];
      const why = mayNot({ writes, home, password, login, readonly: production.readonly, from: from as string | undefined, token: given as string | undefined, right: token });
      if (why) return void send.json(req, res, { error: `refused: ${why}` }, 403);
      const what = url.pathname.slice(PATH.length);
      try {
        if (writes) return void send.json(req, res, await change(what, await body(req, 200_000)));
        if (what === 'events') return listen(res);
        if (what === 'accounts') return void send.json(req, res, { ...accounts.all(now(), !production.readonly), token });
        if (what === 'models') return void send.json(req, res, await models());
        if (what === 'earlier') return void send.json(req, res, pageWith(url.searchParams.get('before') ?? undefined));
        if (what === 'at-work') return void send.json(req, res, panel.now(now()));
        if (what === 'at-work/output') return void send.json(req, res, panel.output(now(), url.searchParams.get('id') ?? ''));
        if (what === 'agents') return void send.json(req, res, { agents: panel.agents(now()) });
        const [, agent, stepId, picture] = /^(?:agents\/([\w-]{1,100})\/?)?(?:steps\/([\w-]{1,100})(?:\/pictures\/(\d{1,2}))?)?$/.exec(what) ?? [];
        if (agent && !stepId) return void send.json(req, res, panel.agent(now(), agent));
        if (stepId && picture) {
          const seen = await panel.pictureOf(agent, stepId, Number(picture));
          return void (seen ? send.bytes(req, res, seen.data, seen.type, CACHE.forGood) : send.json(req, res, { error: 'this picture is not kept any more' }, 404));
        }
        if (stepId) {
          const step = agent ? panel.stepOf(agent, stepId) : steps.whole(stepId);
          return void send.json(req, res, step ? { step } : { error: 'this step is not kept any more' }, step ? 200 : 404);
        }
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

/** One server for the built page and the file server, and the same file server hung into Vite for work on it. */
import { setTimeout as pause } from 'node:timers/promises';
import { production } from '../production.ts';
import { withProduction } from './page.ts';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pictures } from '../media/pictures.ts';
import { frames } from '../media/frame.ts';
import { loudness } from '../media/loudness.ts';
import { scrubs } from '../media/scrub.ts';
import { sounds } from '../media/sound.ts';
import { showInFolder } from '../media/folder.ts';
import { readInUse } from '../accounts/file.ts';
import { allowance } from '../allowance/allowance.ts';
import { askClaude } from '../allowance/ask.ts';
import { keepAllowance } from '../allowance/file.ts';
import { answers } from './answers.ts';
import { api, type Ctx } from './api.ts';
import { CACHE } from './cache.ts';
import { farDirector } from '../director/far.ts';
import { wayTo } from '../director/start.ts';
import { directorDoor, isDirectors } from './director.ts';
import { earlyLinks } from './early.ts';
import { admit, fromHere, type Door } from './guard.ts';
import { live } from './live.ts';
import { inside } from './safe.ts';
import * as send from './send.ts';

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2',
};
export const POLICY = "default-src 'self'; img-src 'self' data: blob:; media-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'";
/** From outside, films are watched in YouTube's player: its script and its frame, by exact host. This machine asks Google nothing. */
export const AWAY_POLICY = `${POLICY}; script-src 'self' https://www.youtube.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com`;

/** `leads`: false while another site of this production makes the pictures beforehand and looks after the director's program. */
export function context(root: string, folder = showInFolder, leads = () => true): Ctx {
  const [film, small] = [live(root), pictures(root)];
  film.follow((news) => { if ('ahead' in news && leads()) small.beforehand(news.ahead); });
  const [still, heard] = [frames(root), sounds()];
  return { root, pictures: small, frames: still, sounds: heard, scrubs: scrubs(root), loudness: loudness(root), allowance: allowance(() => askClaude(root, readInUse(root).folder), Date.now, (known) => keepAllowance(root, known), () => readInUse(root).id), folder, live: film, answers: answers(root, film), director: directorDoor(root, farDirector(wayTo(root, leads))) };
}

export async function handle(req: IncomingMessage, res: ServerResponse, ctx: Ctx, door: Door, page?: string): Promise<boolean> {
  const who = await admit(req.method ?? 'GET', req.headers, door, req.socket.remoteAddress);
  if (!who.ok) {
    if (who.status === 401) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Greenlight", charset="UTF-8"');
      // A guesser has one try in a while.
      await pause(400);
    }
    void send.json(req, res, { error: `refused: ${who.why}` }, who.status);
    return true;
  }
  const url = new URL(req.url ?? '/', 'http://site');
  const home = fromHere(req.headers, door.port, req.socket.remoteAddress);
  if (isDirectors(url.pathname)) {
    await ctx.director.handle(req, res, url, { home, password: !!door.password, login: !home && !!door.outside });
    return true;
  }
  if (url.pathname.startsWith('/api/')) {
    await api(req, res, ctx, url, home);
    return true;
  }
  if (!page) return false;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send.json(req, res, { error: 'no such door' }, 405);
    return true;
  }
  // Every address of the page (/shot/harbour%2Ffirst-boat, /judge) is the one page.
  const asset = /^\/assets\/[\w.-]+$/.test(url.pathname) ? url.pathname.slice(1) : 'index.html';
  const full = inside(page, asset);
  if (!full) send.json(req, res, { error: 'the page is not built: run pnpm build' }, 404);
  else {
    res.setHeader('Content-Security-Policy', production.extras.youtube && !home ? AWAY_POLICY : POLICY);
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (asset === 'index.html') {
      res.setHeader('Link', await earlyLinks(url, ctx.answers.topOf));
      await send.text(req, res, 200, TYPES['html'], withProduction(readFileSync(full, 'utf8'), home));
    } else await send.file(req, res, full, TYPES[asset.slice(asset.lastIndexOf('.') + 1)] ?? 'application/octet-stream', CACHE.forGood);
  }
  return true;
}

export function serve(ctx: Ctx, door: Door, dist = join(import.meta.dirname, '..', '..', 'dist')): Server {
  return createServer((req, res) => {
    void handle(req, res, ctx, door, dist).catch((e) => {
      console.error(e);
      res.destroy();
    });
  });
}

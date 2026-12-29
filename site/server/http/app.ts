/** One server for the built page and the file server, and the same file server hung into Vite for work on it. */
import { setTimeout as pause } from 'node:timers/promises';
import { withProduction } from './page.ts';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pictures } from '../media/pictures.ts';
import { momentOf } from '../director/moment.ts';
import { frames } from '../media/frame.ts';
import { loudness } from '../media/loudness.ts';
import { scrubs } from '../media/scrub.ts';
import { sounds } from '../media/sound.ts';
import { showInFolder } from '../media/folder.ts';
import { answers } from './answers.ts';
import { api, type Ctx } from './api.ts';
import { CACHE } from './cache.ts';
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

export function context(root: string, folder = showInFolder): Ctx {
  const [film, small] = [live(root), pictures(root)];
  film.follow((news) => { if ('ahead' in news) small.beforehand(news.ahead); });
  const [still, heard] = [frames(root), sounds()];
  return { root, pictures: small, frames: still, sounds: heard, scrubs: scrubs(root), loudness: loudness(root), folder, live: film, answers: answers(root, film), director: directorDoor(root, momentOf(root, still, heard)) };
}

export async function handle(req: IncomingMessage, res: ServerResponse, ctx: Ctx, door: Door, page?: string): Promise<boolean> {
  const who = admit(req.method ?? 'GET', req.headers, door);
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
    await ctx.director.handle(req, res, url, { home, password: !!door.password });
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
    res.setHeader('Content-Security-Policy', POLICY);
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (asset === 'index.html') {
      res.setHeader('Link', await earlyLinks(url, ctx.answers.topOf));
      await send.text(req, res, 200, TYPES['html'], withProduction(readFileSync(full, 'utf8')));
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

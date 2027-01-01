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
import { showInFolder } from '../computer/folder.ts';
import { readInUse } from '../accounts/file.ts';
import { allowance } from '../allowance/allowance.ts';
import { askClaude } from '../allowance/ask.ts';
import { keepAllowance } from '../allowance/file.ts';
import { answers } from './answers.ts';
import { api, type Ctx } from './api.ts';
import { CACHE } from './cache.ts';
import { farDirector } from '../director/far.ts';
import { wayTo } from '../director/start.ts';
import { bridge, isBridge } from './bridge.ts';
import { directorDoor, isDirectors } from './director.ts';
import { earlyLinks } from './early.ts';
import { admit, fromHere, type Door } from './guard.ts';
import { live } from './live.ts';
import { isPeers, peersDoor } from './peers.ts';
import { peersIn } from '../peers/peers.ts';
import { inside } from '../base/inside.ts';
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
  return { root, pictures: small, frames: still, sounds: heard, scrubs: scrubs(root), loudness: loudness(root), allowance: allowance(async () => { const { folder, outside } = readInUse(root); return outside ? undefined : askClaude(root, folder); }, Date.now, (known) => keepAllowance(root, known), () => readInUse(root).id), folder, live: film, answers: answers(root, film), director: directorDoor(root, farDirector(wayTo(root, leads))), peers: peersDoor(peersIn(root)) };
}

/** Who may not come in has been answered already. */
export async function letIn(req: IncomingMessage, res: ServerResponse, door: Door): Promise<boolean> {
  const who = await admit(req.method ?? 'GET', req.headers, door, req.socket.remoteAddress);
  if (who.ok) return true;
  if (who.status === 401) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Greenlight", charset="UTF-8"');
    // A guesser has one try in a while.
    await pause(400);
  }
  void send.json(req, res, { error: `refused: ${who.why}` }, who.status);
  return false;
}

/** A file of the built page; `html` finishes the one page before it goes. */
export async function sendBuilt(req: IncomingMessage, res: ServerResponse, page: string, pathname: string, html: (text: string) => Promise<string> | string, policy = POLICY): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return void send.json(req, res, { error: 'no such door' }, 405);
  // Every address of the page (/shot/harbour%2Ffirst-boat, /judge) is the one page.
  const asset = /^\/assets\/[\w.-]+$/.test(pathname) ? pathname.slice(1) : 'index.html';
  const full = inside(page, asset);
  if (!full) return void send.json(req, res, { error: 'the page is not built: run pnpm build' }, 404);
  res.setHeader('Content-Security-Policy', policy);
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (asset === 'index.html') await send.text(req, res, 200, TYPES['html'], await html(readFileSync(full, 'utf8')));
  else await send.file(req, res, full, TYPES[asset.slice(asset.lastIndexOf('.') + 1)] ?? 'application/octet-stream', CACHE.forGood);
}

export async function handle(req: IncomingMessage, res: ServerResponse, ctx: Ctx, door: Door, page?: string): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://site');
  // It has a narrower way in than the site: this machine alone, and no browser.
  if (isBridge(url.pathname)) { await bridge(req, res, url, ctx.root, door); return true; }
  if (!(await letIn(req, res, door))) return true;
  const home = fromHere(req.headers, door.port, req.socket.remoteAddress);
  const visitor = { home, password: !!door.password, login: !home && !!door.outside };
  if (isDirectors(url.pathname)) { await ctx.director.handle(req, res, url, visitor); return true; }
  if (isPeers(url.pathname)) { await ctx.peers.handle(req, res, url, visitor); return true; }
  if (url.pathname.startsWith('/api/')) {
    await api(req, res, ctx, url, home);
    return true;
  }
  if (!page) return false;
  await sendBuilt(req, res, page, url.pathname, async (html) => {
    res.setHeader('Link', await earlyLinks(url, ctx.answers.topOf));
    return withProduction(html, home);
  }, production.extras.youtube && !home ? AWAY_POLICY : POLICY);
  return true;
}

export const DIST = join(import.meta.dirname, '..', '..', 'dist');

export function serve(ctx: Ctx, door: Door, dist = DIST): Server {
  return createServer((req, res) => {
    void handle(req, res, ctx, door, dist).catch((e) => {
      console.error(e);
      res.destroy();
    });
  });
}

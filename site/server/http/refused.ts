/**
 * The site of a production whose settings can't be used: each page says which setting and what would be right.
 * Nothing of the production is read or done.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { DIST, letIn, sendBuilt } from './app.ts';
import { isDirectors } from './director.ts';
import type { Door } from './guard.ts';
import { withRefusal } from './page.ts';
import * as send from './send.ts';

/** `page`: where the built page lies; without it (Vite has the page) only the doors answer. */
export async function handleRefused(req: IncomingMessage, res: ServerResponse, refused: string, door: Door, page?: string): Promise<boolean> {
  if (!(await letIn(req, res, door))) return true;
  const { pathname } = new URL(req.url ?? '/', 'http://site');
  if (pathname.startsWith('/api/') || isDirectors(pathname)) {
    await send.json(req, res, { error: refused }, 503);
    return true;
  }
  if (!page) return false;
  await sendBuilt(req, res, page, pathname, (html) => withRefusal(html, refused));
  return true;
}

export const serveRefused = (refused: string, door: Door, dist = DIST): Server =>
  createServer((req, res) => { void handleRefused(req, res, refused, door, dist).catch((e) => { console.error(e); res.destroy(); }); });

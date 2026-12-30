import { createReadStream, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { CACHE } from './cache.ts';
import { pack, type Body } from './pack.ts';
import { byteRange } from './range.ts';

/** `key`: names the body, so that it is packed once and not for every visitor. */
export async function text(req: IncomingMessage, res: ServerResponse, status: number, type: string, body: Body,
  cache: string = CACHE.never, key?: string, more: OutgoingHttpHeaders = {}): Promise<void> {
  const { data, encoding } = await pack(String(req.headers['accept-encoding'] ?? ''), body, key, cache === CACHE.forGood);
  res.writeHead(status, {
    'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff',
    Vary: 'Accept-Encoding', ...(encoding ? { 'Content-Encoding': encoding } : {}), ...more,
  });
  res.end(req.method === 'HEAD' ? undefined : data);
}
/** `body`: JSON already. */
export const ready = (req: IncomingMessage, res: ServerResponse, body: string, status = 200) =>
  text(req, res, status, 'application/json; charset=utf-8', body);
export const json = (req: IncomingMessage, res: ServerResponse, value: unknown, status = 200) => ready(req, res, JSON.stringify(value), status);

/** JSON with a version: a browser that holds this version is told so, and nothing more is sent. */
export async function versioned(req: IncomingMessage, res: ServerResponse, part: { body: Body; version: string }): Promise<void> {
  // A weak tag: a proxy that packs the body anew leaves it standing.
  const tag = `W/"${part.version}"`;
  if (String(req.headers['if-none-match'] ?? '').includes(`"${part.version}"`)) {
    res.writeHead(304, { ETag: tag, 'Cache-Control': CACHE.askAgain });
    return void res.end();
  }
  await text(req, res, 200, 'application/json; charset=utf-8', part.body, CACHE.askAgain, part.version, { ETag: tag });
}

/** A picture out of the memory; it is packed already. */
export function bytes(req: IncomingMessage, res: ServerResponse, data: Buffer, type: string, cache: string): void {
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : data);
}

const PACKS_WELL = /^(text\/|image\/svg)/;

export async function file(req: IncomingMessage, res: ServerResponse, full: string, type: string, cache: string = CACHE.aMinute): Promise<void> {
  const { size, mtimeMs } = statSync(full);
  if (PACKS_WELL.test(type)) return text(req, res, 200, type, readFileSync(full), cache, `${full}|${mtimeMs}|${size}`);
  const range = byteRange(req.headers.range, size);
  if (range === 'none') {
    res.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Cache-Control': CACHE.never });
    return void res.end();
  }
  const { start, end } = range === 'whole' ? { start: 0, end: size - 1 } : range;
  res.writeHead(range === 'whole' ? 200 : 206, {
    'Content-Type': type, 'Content-Length': Math.max(0, end - start + 1), 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'Last-Modified': new Date(mtimeMs).toUTCString(),
    'X-Content-Type-Options': 'nosniff',
    ...(range === 'whole' ? {} : { 'Content-Range': `bytes ${start}-${end}/${size}` }),
  });
  if (req.method === 'HEAD' || size === 0) return void res.end();
  const stream = createReadStream(full, { start, end });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

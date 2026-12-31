/** The routes under /api. Reading: state, events, files. Writing: the few things the design allows. */
import { production } from '../production.ts';
import { statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { kindOf, MIME, ext } from '../../../core/formats/kinds.ts';
import type { Pictures } from '../media/pictures.ts';
import { MOMENTS, widthFor } from '../media/small.ts';
import type { Frames } from '../media/frame.ts';
import { liesIn } from '../model/made-sheet.ts';
import type { Sounds } from '../media/sound.ts';
import { takeAnswer } from '../write/answer.ts';
import { oneAtATime, once } from '../store/once.ts';
import { arrivedData, pictureIds, takePicture } from '../write/pictures.ts';
import { sizeOf } from '../read/made-disk.ts';
import { strip } from '../read/stranger-strip.ts';
import { markRead } from '../write/bell.ts';
import { setCut } from '../write/cut.ts';
import { addComment } from '../write/feed.ts';
import { setHeart } from '../write/heart.ts';
import { addNote, closeGreenNotes } from '../write/notes.ts';
import { Refused } from '../../../core/refused.ts';
import { addReference, takeBack } from '../write/reference.ts';
import type { Allowance } from '../../../core/rules/pace.ts';
import { scrubSheet } from '../../shared/scrub.ts';
import type { Loudness } from '../media/loudness.ts';
import type { Scrubs } from '../media/scrub.ts';
import type { showInFolder } from '../computer/folder.ts';
import { changeTimeline } from '../write/timeline.ts';
import { giveVerdict } from '../write/verdict.ts';
import { answered, type Answers } from './answers.ts';
import { pictureCache } from './cache.ts';
import { inside } from '../base/inside.ts';
import type { DirectorDoor } from './director.ts';
import type { Live } from './live.ts';
import * as send from './send.ts';
import type { ShortDoor } from './short.ts';

export interface Ctx { root: string; live: Live; answers: Answers; pictures: Pictures; frames: Frames; sounds: Sounds; scrubs: Scrubs; loudness: Loudness; allowance: (fresh?: number) => Promise<Allowance | undefined>; folder: typeof showInFolder; director: DirectorDoor; short: ShortDoor }

export async function body(req: IncomingMessage, max = 36_000_000): Promise<any> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > max) throw new Refused('too much was sent');
    parts.push(chunk as Buffer);
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Refused('not JSON'); }
}

/** Told when the one who asked has gone away. */
function goneOf(res: ServerResponse): AbortSignal {
  const gone = new AbortController();
  res.on('close', () => gone.abort());
  return gone.signal;
}

async function media(req: IncomingMessage, res: ServerResponse, ctx: Ctx, url: URL, home: boolean) {
  const rel = url.searchParams.get('p') ?? '';
  const full = kindOf(rel) ? inside(ctx.root, rel) : undefined;
  if (!full) return send.json(req, res, { error: 'no such picture or film' }, 404);
  if (url.pathname === '/api/film' || url.pathname === '/api/wave') {
    const wanted = url.pathname === '/api/wave' ? ['audio'] : ['video', 'audio'];
    if (!wanted.includes(kindOf(rel)!)) return send.json(req, res, { error: 'no such film or sound' }, 404);
    const told = await (url.pathname === '/api/wave' ? ctx.sounds.wave(full) : ctx.sounds.info(full)).catch(() => undefined);
    return told ? send.json(req, res, told) : send.json(req, res, { error: 'it could not be read' }, 404);
  }
  if (url.pathname === '/api/strip') {
    const stills = kindOf(rel) === 'video' ? await ctx.sounds.info(full).then((film) => strip(ctx.root, full, film.seconds)).catch(() => undefined) : undefined;
    if (!stills) return send.json(req, res, { error: 'no stills' }, 404);
    return send.file(req, res, stills, 'image/jpeg', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  if (url.pathname === '/api/scrub' || url.pathname === '/api/scrub-sheet') {
    // The first is told at once, from the film's head; the second is made when it is first asked for.
    const film = kindOf(rel) === 'video' ? await ctx.sounds.info(full).catch(() => undefined) : undefined;
    const sheet = film && scrubSheet(film);
    if (!sheet) return send.json(req, res, { error: 'no such film' }, 404);
    if (url.pathname === '/api/scrub') return send.json(req, res, sheet);
    const picture = await ctx.scrubs(full, sheet);
    if (!picture) return send.json(req, res, { error: 'it could not be read' }, 404);
    return send.file(req, res, picture, 'image/jpeg', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  if (url.pathname === '/api/loudness') {
    const film = kindOf(rel) === 'video' ? await ctx.sounds.info(full).catch(() => undefined) : undefined;
    const list = film && await ctx.loudness(full, film.sound);
    if (!list) return send.json(req, res, { error: 'it could not be read' }, 404);
    return send.file(req, res, list, 'application/json; charset=utf-8', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  if (url.pathname === '/api/frame') {
    const film = kindOf(rel) === 'video' ? await ctx.sounds.info(full).catch(() => undefined) : undefined;
    const frame = film && await ctx.frames.at(full, Number(url.searchParams.get('s') || NaN), film);
    if (!frame) return send.json(req, res, { error: 'no such frame' }, 404);
    return send.file(req, res, frame, 'image/jpeg', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  if (url.pathname === '/api/thumb' && url.searchParams.has('at')) {
    const which = Number(url.searchParams.get('at'));
    const frame = kindOf(rel) === 'video' && which in MOMENTS ? await ctx.pictures.small(full, { which }, goneOf(res)) : undefined;
    if (!frame) return send.json(req, res, { error: 'no small picture' }, 404);
    return send.file(req, res, frame, 'image/jpeg', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  if (url.pathname === '/api/thumb') {
    const width = widthFor(+(url.searchParams.get('w') ?? 360));
    const cell = url.searchParams.get('cell');
    if (cell !== null && (kindOf(rel) !== 'image' || !liesIn(cell, sizeOf(full)))) return send.json(req, res, { error: 'no such still' }, 404);
    const small = kindOf(rel) === 'audio' ? undefined : await ctx.pictures.small(full, { width, cell: cell ?? undefined }, goneOf(res));
    if (!small) return send.json(req, res, { error: 'no small picture' }, 404);
    return send.file(req, res, small, 'image/jpeg', pictureCache(url.searchParams.get('v'), statSync(full).mtimeMs));
  }
  // Where films are watched on YouTube from outside, no film leaves this machine as bytes. Stills and sounds are sent.
  if (production.extras.youtube && !home && (kindOf(rel) === 'video' || kindOf(full) === 'video')) {
    return send.json(req, res, { error: 'from outside, films are watched on YouTube' }, 403);
  }
  return send.file(req, res, full, MIME[ext(rel)]);
}

/** A window of this machine: only for one who sits at it. */
async function folder(file: unknown, ctx: Ctx, home: boolean): Promise<object> {
  if (!home) throw new Refused('a folder opens only on the computer the site runs on');
  const full = typeof file === 'string' && kindOf(file) ? inside(ctx.root, file) : undefined;
  if (!full) throw new Refused('no such picture, film or sound');
  await ctx.folder(full);
  return {};
}

async function change(path: string, data: any, ctx: Ctx): Promise<unknown> {
  if (path === '/api/op') return oneAtATime(async () => {
    if (data.op === 'green') await closeGreenNotes(ctx.root, data.id);
    return changeTimeline(ctx.root, data);
  });
  if (path === '/api/note') return once(ctx.root, data.try, async () => { await addNote(ctx.root, data); });
  if (path === '/api/comment') return once(ctx.root, data.try, () => addComment(ctx.root, data));
  if (path === '/api/read') return oneAtATime(() => markRead(ctx.root, data));
  if (path === '/api/verdict') return once(ctx.root, data.try, () => giveVerdict(ctx.root, data));
  if (path === '/api/picture') return takePicture(ctx.root, data);
  if (path === '/api/heart') return oneAtATime(() => setHeart(ctx.root, data));
  if (path === '/api/cut') return oneAtATime(() => setCut(ctx.root, data));
  if (path === '/api/answer') return takeAnswer(ctx.root, data);
  if (path === '/api/reference') {
    // Several pictures are several references, with the same words.
    if (!data.page) return once(ctx.root, data.try, () => {
      const brought = pictureIds(data.pictures).map((id) => ({ ...data, data: arrivedData(ctx.root, id) }));
      return { path: (brought.length ? brought : [data]).map((r) => addReference(ctx.root, r))[0] };
    });
    takeBack(ctx.root, data);
    return { path: data.page };
  }
  throw new Refused('no such door');
}

export async function api(req: IncomingMessage, res: ServerResponse, ctx: Ctx, url: URL, home: boolean): Promise<void> {
  try {
    if (req.method === 'POST') {
      if (url.pathname === '/api/folder') return send.json(req, res, await folder((await body(req, 10_000)).file, ctx, home));
      if (production.readonly) throw new Refused('this site was started for reading only');
      // Neither changes a page of the film.
      if (url.pathname === '/api/short') return send.json(req, res, ctx.short.lines(await body(req, 400_000)));
      if (url.pathname === '/api/short-setting') return send.json(req, res, ctx.short.choose(await body(req, 1_000)));
      const result = await change(url.pathname, await body(req), ctx);
      await ctx.live.build();
      ctx.answers.forget();
      return send.json(req, res, result ?? {});
    }
    if (url.pathname === '/api/state' || url.pathname === '/api/words') {
      const part = await ctx.live.part(url.pathname === '/api/state' ? 'first' : 'words');
      return part ? send.versioned(req, res, part) : send.json(req, res, { error: 'the film could not be read' }, 500);
    }
    if (answered(url.pathname)) {
      const { status, body, version } = await ctx.answers.at(url);
      return await (version ? send.versioned(req, res, { body, version }) : send.ready(req, res, body, status));
    }
    if (url.pathname === '/api/allowance') return send.json(req, res, { allowance: production.readonly ? undefined : await ctx.allowance() });
    if (url.pathname === '/api/short-setting') return send.json(req, res, ctx.short.state());
    if (url.pathname === '/api/events') return await ctx.live.listen(res);
    if (['/api/file', '/api/thumb', '/api/film', '/api/wave', '/api/strip', '/api/scrub', '/api/scrub-sheet', '/api/loudness', '/api/frame'].includes(url.pathname)) return await media(req, res, ctx, url, home);
    send.json(req, res, { error: 'no such door' }, 404);
  } catch (e) {
    const refused = e instanceof Refused;
    if (!refused) console.error(e);
    if (!res.headersSent) send.json(req, res, { error: refused ? e.message : 'something went wrong on the server' }, refused ? 400 : 500);
    else res.destroy();
  }
}

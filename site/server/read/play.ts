/** /api/studio/play/<shot>: the drafts of a shot from the first to the last, with the patron's words on those they spoke about. */
import { idIn } from './door-id.ts';
import { DIR, pages } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { versionedOf } from '../../../core/formats/timeline.ts';
import type { MadeCell } from '../model/made-types.ts';
import { stills } from './made-disk.ts';
import { verdicts } from './made-shot.ts';
import { readNotes } from './notes.ts';
import { chosenLast, lineOf, thin, type PlayFile } from './play-line.ts';
import { quotesIn, wordsOn, type PlaySaid } from './play-words.ts';
import { readSent } from './sent.ts';
import { list, read } from './studio-disk.ts';
import type { StudioAnswer } from './studio.ts';
import { readTimeline } from '../../../core/formats/timeline.ts';
import { isVerdictPage } from '../../../core/formats/folders.ts';

/** `cell`: a sheet of stills is shown by one of them. */
export interface PlayDraft extends PlayFile { cell?: MadeCell; said: PlaySaid[] }
export interface Play { shot: string; name: string; drafts: PlayDraft[] }

/** With fewer there is no way to be seen. */
export const FEWEST = 4;
const MOST = 30;
const SMALL = 300;
/** So many silent drafts have a place in forty seconds beside so many words: about 3.2 s for each of these, 0.4 s for a draft. */
const roomBeside = (words: number) => Math.max(8, Math.floor((40 - 3.2 * words) / 0.4));

/** What the verdict pages quote of them. */
export const quoted = (root: string): Set<string> =>
  quotesIn(list(root, DIR.verdicts).files.filter(isVerdictPage).map((f) => read(root, `${DIR.verdicts}/${f}`) ?? '').join('\n'));

export function draftsOf(root: string, id: string): Play | undefined {
  const tree = filmTree(root);
  const scenes = tree.sections.flatMap((s) => s.scenes);
  const shot = versionedOf(tree).find((s) => s.id === id);
  if (!shot) return;
  const line = lineOf(root, scenes, shot);
  const sent = readSent(read(root, pages.sent) ?? '').items;
  const quotes = quoted(root);
  const notes = readNotes(read(root, pages.notes) ?? '').items.filter((n) => n.id === id);
  const said = wordsOn(line, verdicts(root), quotes, notes, sent);
  const shown = new Set(sent.map((s) => s.file));
  // What they spoke about always stays; what they were shown stays while there is room for it.
  const seen = thin(line, MOST, (f) => said.has(f.path) || shown.has(f.path));
  const most = Math.min(MOST, said.size + roomBeside([...said.values()].flat().length));
  const drafts = chosenLast(thin(seen, most, (f) => said.has(f.path)), (f) => said.has(f.path), sent);
  return { shot: id, name: shot.name, drafts: drafts.map((f) => ({ ...f, said: said.get(f.path) ?? [] })) };
}

/** What stands for a draft: itself, or one still of a sheet. */
export async function stillOf(root: string, d: PlayFile): Promise<PlayFile & { cell?: MadeCell }> {
  const { path, mtime, film } = d;
  if (film) return { path, mtime, film };
  const all = (await stills(root, d)).rows.flat();
  return { path, mtime, cell: all[0]?.cell };
}

async function withCells(root: string, play: Play): Promise<Play> {
  const drafts = await Promise.all(play.drafts.map(async (d): Promise<PlayDraft> => {
    return { ...d, ...(await stillOf(root, d)) };
  }));
  // One small still of many is nothing to look at full size, unless they spoke about it.
  const large = drafts.filter((d) => !d.cell || d.cell.w >= SMALL || d.said.length);
  return { ...play, drafts: large.length >= FEWEST ? large : drafts };
}

const KEPT_MS = 15_000;
const held = new Map<string, { at: number; value: Play | undefined }>();

/** `?has` says only whether it is offered, without reading a picture. */
export async function playAnswer(root: string, url: URL): Promise<StudioAnswer> {
  const id = idIn(url);
  if (!id) return { status: 404, body: { error: 'no such door' } };
  const key = `${root}|${id}`;
  let have = held.get(key);
  if (!have || Date.now() - have.at >= KEPT_MS) {
    if (held.size > 100) held.clear();
    held.set(key, (have = { at: Date.now(), value: draftsOf(root, id) }));
  }
  const play = have.value;
  const has = !!play && play.drafts.length >= FEWEST;
  if (url.searchParams.has('has')) return { status: 200, body: { has } };
  return has ? { status: 200, body: await withCells(root, play) } : { status: 404, body: { error: 'too few drafts' } };
}

/**
 * /api/studio/stranger/<shot>: what somebody who knows nothing thought while they watched a film of this shot. Their
 * page stands beside the film: "twice.seen.md" beside "twice.mp4" (docs/formats/first-sight.md), or "twice.stranger.md"
 * where somebody watched it running: lines "- M:SS | mood | thought" under "## Seen", and "- M:SS | words" under "## Meant".
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { idIn } from './door-id.ts';
import { readFirstSight, type FirstSight } from './first-sight.ts';
import { filmTree } from './film-tree.ts';
import { expand } from '../media/files.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { list, mtime, read } from './studio-disk.ts';
import type { StudioAnswer } from './studio.ts';
import { flat } from '../../../core/formats/text.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { readTimeline, type RawShot } from '../../../core/formats/timeline.ts';

export const MOODS = ['surprised', 'bored', 'lost'] as const;
export type Mood = (typeof MOODS)[number];
export interface Thought { at: number; words: string }
/** From here on they felt so, until the next one; without a mood, nothing out of the ordinary. */
export interface Feeling { at: number; mood?: Mood }
export interface Watched { seen: Thought[]; meant: Thought[]; feelings: Feeling[] }
/** `earlier`: what they watched is not this very film but one before it. */
export interface StrangerFilm extends Watched { path: string; mtime: number; earlier?: boolean; sight?: FirstSight }
export interface Stranger { shot: string; name: string; films: StrangerFilm[] }

const LINE = /^\s*[-*]\s+(?:(\d+):)?(\d+(?:\.\d+)?)\s*\|(.*)$/;
const isMood = (s: string): s is Mood => (MOODS as readonly string[]).includes(s);
const inOrder = <T extends { at: number }>(all: T[]): T[] => all.sort((a, b) => a.at - b.at);

/** A line without words changes only how they felt: the thought before it goes on. Pure. */
export function readStranger(text: string): Watched & { earlier: boolean } {
  const { head, body } = frontMatter(text);
  const out: Watched = { seen: [], meant: [], feelings: [] };
  let part: 'seen' | 'meant' | 'aside' = 'seen';
  for (const line of body.split('\n')) {
    const title = /^##\s+(.+?)\s*$/.exec(line)?.[1];
    if (title) part = /^meant$/i.test(title) ? 'meant' : /^seen$/i.test(title) ? 'seen' : 'aside';
    const m = LINE.exec(line);
    if (!m || part === 'aside') continue;
    const at = +(m[1] ?? 0) * 60 + +m[2];
    const [first, ...rest] = m[3].split('|');
    if (part === 'meant') {
      if (flat(m[3])) out.meant.push({ at, words: flat(m[3]) });
      continue;
    }
    const felt = flat(first).toLowerCase();
    const marked = rest.length > 0 && (!felt || isMood(felt)) || isMood(felt);
    const words = flat(marked ? rest.join('|') : m[3]);
    out.feelings.push({ at, ...(marked && isMood(felt) ? { mood: felt } : {}) });
    if (words) out.seen.push({ at, words });
  }
  return { seen: inOrder(out.seen), meant: inOrder(out.meant), feelings: inOrder(out.feelings), earlier: /\bearlier\b/i.test(head.saw ?? '') };
}

const RUNNING = '.stranger.md';
const STILLS = '.seen.md';
const isPage = (name: string) => name.endsWith(RUNNING) || name.endsWith(STILLS);

/** The film a page stands beside: "1.stranger.md" and "1.mp4.stranger.md" both speak of "1.mp4". */
function filmOf(root: string, page: string): string | undefined {
  const cut = page.lastIndexOf('/');
  const [folder, name] = [page.slice(0, cut), page.slice(cut + 1, page.lastIndexOf('.', page.length - 4))];
  const film = list(root, folder).files.find((f) => kindOf(f) === 'video' && (f === name || f.replace(/\.\w+$/, '') === name));
  return film && `${folder}/${film}`;
}

const NOTHING: Watched = { seen: [], meant: [], feelings: [] };
/** The first signs of the hash of its bytes, as the sent list has them. */
const markOf = (root: string, path: string): string => createHash('sha1').update(readFileSync(join(root, path))).digest('hex').slice(0, 12);

export function watchedOf(root: string, shot: RawShot): Stranger {
  const pages = shot.where.flatMap((w) => expand(root, w, isPage)).sort((a, b) => b.mtime - a.mtime);
  const films = new Map<string, StrangerFilm>();
  for (const page of pages) {
    const path = filmOf(root, page.path);
    if (!path || films.has(path)) continue;
    const text = read(root, page.path) ?? '';
    const sight = page.path.endsWith(STILLS) ? readFirstSight(text) : undefined;
    const { earlier, ...watched } = sight ? { ...NOTHING, earlier: !!sight.mark && sight.mark !== markOf(root, path) } : readStranger(text);
    if (!watched.seen.length && !sight?.strangers.length) continue;
    const made = mtime(root, path);
    films.set(path, { path, mtime: made, ...watched, ...(sight ? { sight } : {}), ...(earlier || (!sight && made > page.mtime) ? { earlier: true } : {}) });
  }
  return { shot: shot.id, name: shot.name, films: [...films.values()] };
}

const KEPT_MS = 15_000;
const held = new Map<string, { at: number; value: Stranger | undefined }>();

/** `?has` says only whether anybody watched. */
export function strangerAnswer(root: string, url: URL): StudioAnswer {
  const id = idIn(url);
  if (!id) return { status: 404, body: { error: 'no such door' } };
  const key = `${root}|${id}`;
  let have = held.get(key);
  if (!have || Date.now() - have.at >= KEPT_MS) {
    const shot = filmTree(root).sections.flatMap((s) => s.scenes).flatMap((c) => c.shots).find((s) => s.id === id);
    if (held.size > 100) held.clear();
    held.set(key, (have = { at: Date.now(), value: shot && watchedOf(root, shot) }));
  }
  const has = !!have.value?.films.length;
  if (url.searchParams.has('has')) return { status: 200, body: { has } };
  return has ? { status: 200, body: have.value } : { status: 404, body: { error: 'no stranger watched it' } };
}

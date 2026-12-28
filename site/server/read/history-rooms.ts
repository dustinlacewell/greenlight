/** The rooms on the disk, their names, and the pictures a message names. */
import { DIR } from '../../shared/folders.ts';
import type { Shot } from '../../shared/effort.ts';
import { dayOf, hourOf, type Named } from '../../shared/history.ts';
import { roomOf, spoken, type Spoken } from '../model/history/rooms.ts';
import type { Room } from '../model/history/rows.ts';
import { shotAt } from './shot-at.ts';
import { mtime, read } from './studio-disk.ts';
import { heading } from './studio-parse.ts';
import { groupBy } from '../model/history/group.ts';


const held = new Map<string, { at: number; said: Spoken[] }>();
function saidIn(root: string, path: string): Spoken[] {
  const at = mtime(root, path);
  const key = `${root}|${path}`;
  const have = held.get(key);
  if (have?.at === at) return have.said;
  const said = spoken(read(root, path) ?? '', at);
  held.set(key, { at, said });
  return said;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What its own page says it is about; else the name of its place. */
function titleOf(root: string, path: string, placeName: string): string {
  const own = /^# (?!\d{4}-\d\d-\d\d\s*$)(?:Talk: |Room: )?(.+)$/m.exec((read(root, path) ?? '').slice(0, 600))?.[1];
  return own && own.length < 60 ? cap(own) : placeName;
}

export const roomsIn = (root: string, folders: string[], placeName: (path: string) => string): Room[] =>
  folders.filter((f) => f.startsWith(`${DIR.areas}/`)).map((f) => `${f}/talk.md`)
    .map((path) => ({ path, title: titleOf(root, path, placeName(path)), said: saidIn(root, path) })).filter((r) => r.said.length);

const FILE = /[\w./\\:%-]*\w\.(?:png|jpe?g|webp|gif|mp4|webm|mov|mp3|wav|flac|ogg)\b/gi;
/** A file as young as this beside its message may still be the one that was meant. */
const GRACE = 2 * 60_000;
const named = (path: string) => path.replace(/\\/g, '/');
/** A path written from the top of the disk is told from the top of the production. */
const fromTop = (root: string, path: string): string => {
  const top = `${root.replace(/\\/g, '/')}/`;
  return path.toLowerCase().startsWith(top.toLowerCase()) ? path.slice(top.length) : path;
};
/** The pictures a text names by their whole path, as they lie there now. */
export function namedIn(root: string, text: string, ts: number, beside = ''): Named[] {
  return [...new Set([...text.matchAll(FILE)].map((m) => fromTop(root, named(m[0]))))].flatMap((name) => {
    const shot = [name, `${beside}/${name}`].map((p) => shotAt(root, p)).find(Boolean);
    if (!shot) return [];
    return [{ name, shot, ...(shot.mtime > ts + GRACE ? { later: true as const } : {}) }];
  });
}

/** The pictures a message of a room names: by their whole path, or as they lie in the room's piece. */
export const namer = (root: string) => (room: Room, s: Spoken): Named[] =>
  namedIn(root, s.text, s.ts, room.path.replace(/(\/room)?\/talk\.md$/, ''));

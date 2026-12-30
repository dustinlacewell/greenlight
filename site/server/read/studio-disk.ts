/** The disk, for the studio: listing without reading, reading once per change, and the one rule of what may be served. */
import { DIR } from '../../shared/folders.ts';
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { inside } from '../base/inside.ts';
import { production } from '../production.ts';

/** Only pages under these folders of the film are ever sent by the studio. */
export const roots = (): string[] => [DIR.departments, DIR.stock, DIR.areas, DIR.record, DIR.knowledge];

/** Folders of frames and caches hold no work one looks at. */
const SKIP = new Set(['frames', 'cache', '__pycache__', 'node_modules']);

/** The full path of a page that may be served, or nothing. Links are followed before the check. */
export function servable(root: string, rel: string): string | undefined {
  if (!/\.md$/i.test(rel) || rel.split(/[/\\]/).includes('..') || rel.includes('\\')) return;
  const full = inside(root, rel);
  if (!full || !/\.md$/i.test(full)) return;
  // The crew's bets are told by read/bets.ts alone, after the patron has chosen.
  if (production.extras.bets && full === inside(root, production.extras.bets)) return;
  const within = roots().some((folder) => {
    try {
      const back = relative(realpathSync(join(root, folder)), full);
      return !!back && back !== '..' && !back.startsWith(`..${sep}`) && !isAbsolute(back);
    } catch {
      return false;
    }
  });
  return within ? full : undefined;
}

export interface Found { files: string[]; folders: string[] }
/** What stands in one folder, by name. A folder that is not there holds nothing. */
export function list(root: string, rel: string): Found {
  const found: Found = { files: [], folders: [] };
  try {
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      if (e.isDirectory()) { if (!SKIP.has(e.name)) found.folders.push(e.name); }
      else if (e.isFile()) found.files.push(e.name);
    }
  } catch { /* not there */ }
  found.files.sort();
  found.folders.sort();
  return found;
}

export function isFolder(root: string, rel: string): boolean {
  try { return statSync(join(root, rel)).isDirectory(); } catch { return false; }
}

export function mtime(root: string, rel: string): number {
  try { return Math.round(statSync(join(root, rel)).mtimeMs); } catch { return 0; }
}

/** Every file under a folder, or the file itself when `rel` names one. */
export function files(root: string, rel: string, deep = 8): string[] {
  try {
    if (statSync(join(root, rel)).isFile()) return [rel];
  } catch { return []; }
  const { files: here, folders } = list(root, rel);
  return [...here.map((f) => `${rel}/${f}`), ...(deep > 0 ? folders.flatMap((d) => files(root, `${rel}/${d}`, deep - 1)) : [])];
}

const held = new Map<string, { at: number; text: string }>();
/** A page's text, read again only when it was written again. */
export function read(root: string, rel: string): string | undefined {
  const full = join(root, rel);
  try {
    const s = statSync(full);
    if (s.size > 1_000_000) return;
    const have = held.get(full);
    if (have?.at === s.mtimeMs) return have.text;
    const text = readFileSync(full, 'utf8');
    held.set(full, { at: s.mtimeMs, text });
    return text;
  } catch {
    return;
  }
}

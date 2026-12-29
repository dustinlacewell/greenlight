/** The feeds of the areas, the pieces and the folders below them: PLACE/room/feed.jsonl. */
import { existsSync, readdirSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../../shared/folders.ts';
import { parseFeed, type FeedEvent } from '../../shared/feed.ts';

/** an area, a piece, and folders below it */
const DEEP = 4;
const SKIP = /^(\.|_|room$)/;

function below(root: string, rel: string, deep: number): string[] {
  if (!deep) return [];
  let held: Dirent[];
  try { held = readdirSync(join(root, rel), { withFileTypes: true }); } catch { return []; }
  return held.filter((e) => e.isDirectory() && !SKIP.test(e.name)).flatMap((e) => {
    const place = `${rel}/${e.name}`;
    const own = `${place}/room/feed.jsonl`;
    return [...(existsSync(join(root, own)) ? [own] : []), ...below(root, place, deep - 1)];
  });
}
export const feedPages = (root: string): string[] => below(root, DIR.areas, DEEP).sort();

/** Everything that happened on every piece, oldest first. `linksOf`: the things of the film a page is about. */
export const readFeeds = (pages: string[], text: (rel: string) => string, linksOf: (page: string) => string[]): FeedEvent[] =>
  pages.flatMap((p) => parseFeed(text(p), linksOf(p))).sort((a, b) => a.ts - b.ts);

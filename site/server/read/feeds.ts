/** The feeds of the areas, the pieces and the folders below them: PLACE/room/feed.jsonl. */
import { feeds } from '../../../core/production.ts';
import { DIR } from '../../shared/folders.ts';
import { parseFeed, type FeedEvent } from '../../shared/feed.ts';

export const feedPages = (root: string): string[] => feeds({ root, paths: DIR }).map((f) => f.page);

/** Everything that happened on every piece, oldest first. `linksOf`: the things of the film a page is about. */
export const readFeeds = (pages: string[], text: (rel: string) => string, linksOf: (page: string) => string[]): FeedEvent[] =>
  pages.flatMap((p) => parseFeed(text(p), linksOf(p))).sort((a, b) => a.ts - b.ts);

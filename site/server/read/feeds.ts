/** The feeds of the areas, the pieces and the folders below them: PLACE/room/feed.jsonl. */
import { feeds } from '../../../core/production.ts';
import { DIR } from '../../shared/folders.ts';
import { parseFeed, type FeedEvent } from '../../shared/feed.ts';

export const feedPages = (root: string): string[] => feeds({ root, paths: DIR }).map((f) => f.page);

/** Everything that happened on every piece, oldest first. `linksOf`: the things of the film a page is about; `alsoOf`: those a shown file is about besides. */
export const readFeeds = (pages: string[], text: (rel: string) => string, linksOf: (page: string) => string[], alsoOf: (file: string) => string[]): FeedEvent[] =>
  pages.flatMap((p) => withFiles(parseFeed(text(p), linksOf(p)), alsoOf)).sort((a, b) => a.ts - b.ts);

/** A post, and each comment under it, is also about what the file of the post is about. */
function withFiles(events: FeedEvent[], alsoOf: (file: string) => string[]): FeedEvent[] {
  const posted = new Map(events.flatMap((e) => (e.what === 'post' && e.file ? [[e.id, e.file] as const] : [])));
  return events.map((e) => {
    const file = posted.get(e.what === 'post' ? e.id : e.of ?? '');
    const also = file ? alsoOf(file).filter((id) => !e.links.includes(id)) : [];
    return also.length ? { ...e, links: [...e.links, ...also] } : e;
  });
}

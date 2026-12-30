/** What the patron says under a post: one line at the end of that piece's feed (docs/formats/feed.md). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CommentRequest } from '../../shared/feed.ts';
import { eventLine, events, nextId, PATRON } from '../../../core/formats/feed.ts';
import { appendLine } from '../../../core/store/append.ts';
import { short } from '../../shared/folders.ts';
import { bellPage } from '../read/bell.ts';
import { feedPages } from '../read/feeds.ts';
import { flat } from '../../../core/formats/text.ts';
import { held } from '../../../core/store/lock.ts';
import { clockText, secondsText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';
import { layPictures } from './pictures.ts';

/** The marks folder is named by a thing of one or two parts: a place further down lies with its piece. */
const thingOf = (page: string): string => short(page).split('/').slice(1, -2).slice(0, 2).join('/') || 'film';

/** The name of the new comment. */
export function addComment(root: string, { of, to, at, words: said, pictures: ids }: CommentRequest, now = new Date()): Promise<{ id: string }> {
  const words = flat(String(said ?? ''));
  // One at a time for each who writes, so that no name is given twice. The command takes the same lock.
  return held(join(root, bellPage()), () => {
    const pages = feedPages(root).map((page) => ({ page, events: events(readFileSync(join(root, page), 'utf8')) }));
    const home = pages.find((p) => p.events.some((e) => e.id === of && e.what === 'post'));
    if (!home) throw new Refused('that post is not there any more');
    if (to && !home.events.some((e) => e.id === to && e.of === of)) throw new Refused('that comment is not there any more');
    const pictures = layPictures(root, thingOf(home.page), clockText(now), ids);
    if (!words && !pictures.length) throw new Refused('the comment is empty');
    const id = nextId(pages.flatMap((p) => p.events.map((e) => e.id)), PATRON);
    const second = Number.isFinite(at) ? Math.round(at! * 10) / 10 : undefined;
    appendLine(join(root, home.page), eventLine({ id, when: secondsText(now), who: PATRON, what: 'comment', of, to, at: second, words, pictures }));
    return { id };
  });
}

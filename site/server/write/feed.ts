/** What the patron says under a post: one line at the end of that piece's feed (docs/formats/feed.md). */
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { nextId, parseFeed, PATRON, type CommentRequest } from '../../shared/feed.ts';
import { short } from '../../shared/folders.ts';
import { bellPage } from '../read/bell.ts';
import { feedPages } from '../read/feeds.ts';
import { flat } from '../../../core/formats/text.ts';
import { held } from '../../../core/store/lock.ts';
import { clockText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';
import { layPictures } from './pictures.ts';

/** True where the page ends in the middle of a line. */
function open(path: string): boolean {
  let file: number;
  try { file = openSync(path, 'r'); } catch { return false; }
  try {
    const { size } = fstatSync(file);
    const last = Buffer.alloc(1);
    return size > 0 && readSync(file, last, 0, 1, size - 1) === 1 && last[0] !== 10;
  } finally { closeSync(file); }
}

/**
 * Adds to the end of a page, whole, while others do the same. It is one write to a file opened only for appending: the
 * system itself finds the end, so that no line of another is lost (test/append.test.ts has eight programs write at once).
 */
export function appendLine(path: string, line: string): void {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${open(path) ? '\n' : ''}${line}\n`, { flag: 'a' });
}

/** The marks folder is named by a thing of one or two parts: a place further down lies with its piece. */
const thingOf = (page: string): string => short(page).split('/').slice(1, -2).slice(0, 2).join('/') || 'film';

/** The name of the new comment. */
export function addComment(root: string, { of, to, at, words: said, pictures: ids }: CommentRequest, now = new Date()): Promise<{ id: string }> {
  const words = flat(String(said ?? ''));
  // One at a time for each who writes, so that no name is given twice. The command takes the same lock.
  return held(join(root, bellPage()), () => {
    const pages = feedPages(root).map((page) => ({ page, events: parseFeed(readFileSync(join(root, page), 'utf8'), []) }));
    const home = pages.find((p) => p.events.some((e) => e.id === of && e.what === 'post'));
    if (!home) throw new Refused('that post is not there any more');
    if (to && !home.events.some((e) => e.id === to && e.of === of)) throw new Refused('that comment is not there any more');
    const pictures = layPictures(root, thingOf(home.page), clockText(now), ids);
    if (!words && !pictures.length) throw new Refused('the comment is empty');
    const id = nextId(pages.flatMap((p) => p.events.map((e) => e.id)), PATRON);
    const two = (n: number) => String(n).padStart(2, '0');
    const line = { id, when: `${clockText(now).replace(' ', 'T')}:${two(now.getSeconds())}`, who: PATRON, what: 'comment', of,
      ...(to ? { to } : {}), ...(Number.isFinite(at) ? { at: Math.round(at! * 10) / 10 } : {}), ...(words ? { words } : {}), ...(pictures.length ? { pictures } : {}) };
    appendLine(join(root, home.page), JSON.stringify(line));
    return { id };
  });
}

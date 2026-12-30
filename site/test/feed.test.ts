/** What the patron writes under a post, and what they have read, on the disk. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { nextId } from '../../core/formats/feed.ts';
import { parseFeed } from '../shared/feed.ts';
import { DIR } from '../shared/folders.ts';
import { readBell } from '../server/read/bell.ts';
import { feedPages } from '../server/read/feeds.ts';
import { beginBell, markRead } from '../server/write/bell.ts';
import { addComment } from '../server/write/feed.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(() => f.remove());
const page = `${DIR.areas}/harbour/deep/under/water/room/feed.jsonl`;
const put = (rel: string, text: string) => { mkdirSync(dirname(join(f.root, rel)), { recursive: true }); writeFileSync(join(f.root, rel), text); };
const post = { id: 'storm-1', when: '2027-03-02T14:00:00', who: 'storm', what: 'post', words: 'First pass' };
put(page, `${JSON.stringify(post)}\n`);
put(`${DIR.areas}/_old/room/feed.jsonl`, `${JSON.stringify({ ...post, id: 'patron-9' })}\n`);
const events = () => parseFeed(readFileSync(join(f.root, page), 'utf8'), []);

it('finds the feeds of areas, pieces and the folders below them, but not what was put away', () => {
  expect(feedPages(f.root)).toContain(page);
  expect(feedPages(f.root).some((p) => p.includes('_old'))).toBe(false);
});
it('names are counted on', () => {
  expect(nextId(['sound-1', 'sound-2-7', 'sound-3'], 'sound')).toBe('sound-4');
  expect(nextId([], 'patron')).toBe('patron-1');
});

describe('a comment', () => {
  it('is one line in the feed of its post, with its second', async () => {
    expect(await addComment(f.root, { of: 'storm-1', words: 'Too\ncalm', at: 47.234 }, new Date(2027, 2, 2, 14, 5, 6))).toEqual({ id: 'patron-1' });
    expect(events().at(-1)).toMatchObject({ id: 'patron-1', who: 'patron', of: 'storm-1', at: 47.2, words: 'Too calm', ts: new Date(2027, 2, 2, 14, 5, 6).getTime() });
    expect((await addComment(f.root, { of: 'storm-1', to: 'patron-1', words: 'Or not' })).id).toBe('patron-2');
  });
  it('that is empty, or answers what is not there, is refused and nothing is written', async () => {
    const before = events().length;
    await expect(addComment(f.root, { of: 'storm-1', words: ' ' })).rejects.toThrow('empty');
    await expect(addComment(f.root, { of: 'gone-1', words: 'x' })).rejects.toThrow('not there');
    await expect(addComment(f.root, { of: 'storm-1', to: 'gone-2', words: 'x' })).rejects.toThrow('not there');
    expect(events()).toHaveLength(before);
  });
});

describe('what was read', () => {
  it('begins once, with all that is there already', async () => {
    expect(readBell(f.root)).toBeUndefined();
    await beginBell(f.root, { entries: [], feed: [] }, 100);
    expect((await beginBell(f.root, { entries: [], feed: [] }, 200)).since).toBe(100);
  });
  it('is kept on the disk, and a second press adds to the first', async () => {
    await markRead(f.root, { read: [{ key: 'a', ts: 150 }] });
    await markRead(f.root, { read: [{ key: 'b', ts: 160 }] });
    expect(readBell(f.root)).toEqual({ since: 100, read: { a: 150, b: 160 } });
  });
  it('is refused when it is not what the bell told', () => expect(markRead(f.root, { read: 'all' } as never)).rejects.toThrow('bell'));
});

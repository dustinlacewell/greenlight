/** Who is told of what in the feeds, and when (docs/formats/feed.md). */
import { expect, it } from 'vitest';
import type { Placed } from '../../../core/formats/feed.ts';
import { due, isNamed, label, postOf, sleeping, unopened, type Asked } from '../../../core/rules/told.ts';

let n = 0;
const event = (who: string, more: Partial<Placed> = {}): Placed =>
  ({ id: `${who}-${++n}`, when: '2027-03-02T10:00:00', who, what: 'post', words: 'the far wall is gone now', place: 'a/b', ...more });
const asked = (more: Partial<Asked> = {}): Asked => ({ me: 'light-1', names: ['light'], follows: ['a/b'], told: new Set(), togetherAt: 0, now: 60, ...more });

it('what is said to me comes at once, what the others do every quarter of an hour or when I post', () => {
  const mine = event('light-1', { kind: 'test', place: 'c/d' });
  const under = event('sound-1', { what: 'comment', of: mine.id, place: 'c/d' });
  const other = event('sound-1', { kind: 'test' });
  const all = [mine, under, other];
  expect(due(all, asked()).lines).toEqual([expect.stringContaining('commented on your test')]);
  expect(due(all, asked({ now: 15 * 60 })).lines).toHaveLength(2);
  expect(due(all, asked({ posted: true }))).toMatchObject({ ids: [under.id, other.id], togetherAt: 60 });
  expect(due(all, asked({ now: 15 * 60, told: new Set([under.id, other.id]) }))).toEqual({ lines: [], ids: [], togetherAt: 0 });
});

it('the patron and the director are told at once on a piece one follows, and nowhere else', () => {
  const said = [event('patron'), event('director'), event('patron', { place: 'c/d' })];
  expect(due(said, asked()).ids).toEqual([said[0].id, said[1].id]);
});

it('nobody is told of their own doings, nor of what was taken up', () => {
  expect(due([event('light-1'), event('patron', { what: 'took' })], asked({ now: 15 * 60 })).lines).toEqual([]);
});

it('a name inside a longer one calls nobody', () => {
  expect([isNamed('@light: look', ['light']), isNamed('@Light-1 look', ['light-1']), isNamed('@light-12 look', ['light-1']), isNamed('a@light.org', ['light'])]).toEqual([true, true, false, false]);
  expect(due([event('sound-1', { words: '@light-1 come', place: 'c/d' })], asked()).lines).toEqual([expect.stringContaining('and calls you')]);
});

it('five lines at most, and the number of the others', () => {
  const posts = Array.from({ length: 7 }, () => event('patron'));
  expect(due(posts, asked()).lines.at(-1)).toBe('and 2 more: greenlight feed waiting light-1 --all');
  expect(due(posts, asked({ all: true })).lines).toHaveLength(7);
  expect(due(posts, asked()).ids).toHaveLength(7);
});

it('a post is named by its file, or by how it begins', () => {
  expect(label(event('a', { file: 'x/y/wall.png' }))).toBe('wall.png');
  expect(label(event('a', { words: 'short words' }))).toBe('"short words"');
  expect(label(event('a', { words: 'word '.repeat(30) }))).toMatch(/^"(word )+\.\.\."$/);
});

it('a comment stands under its post', () => {
  const post = event('light-1');
  const comment = event('sound-1', { what: 'comment', of: post.id });
  expect([postOf([post, comment], comment.id), postOf([post, comment], 'nobody')]).toEqual([post, undefined]);
  expect(unopened([post, comment], 'light-1', [])).toEqual([comment]);
  expect(unopened([post, comment], 'light-1', [comment.id])).toEqual([]);
});

it('one sleeps until woken, and no longer than an hour', () => {
  const asleep = { since: '2027-03-02T10:00:00', waits: 'the bell' };
  const at = (time: string) => new Date(`2027-03-02T${time}`);
  expect(sleeping(asleep, '', at('10:30:00'))).toBe('the bell');
  expect(sleeping(asleep, '2027-03-02T10:10:00', at('10:30:00'))).toBeUndefined();
  expect(sleeping(asleep, '', at('11:00:00'))).toBeUndefined();
  expect(sleeping(undefined, '', at('10:30:00'))).toBeUndefined();
});

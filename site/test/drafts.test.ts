import { describe, expect, it } from 'vitest';
import { isAt, isEmpty, withDraft, type Draft } from '../src/markup/drafts.ts';
import { isFrame, replyOf } from '../src/markup/sending.ts';
import { saidSomething } from '../shared/marked.ts';

const draft = (id: string, more: Partial<Draft> = {}): Draft => ({ id, file: 'a.mp4', second: 45.3, drawing: [[[0, 0], [1, 1]]], words: '', ...more });

describe('an unfinished drawing', () => {
  it('is kept once, the newest last, and not when nothing is on it', () => {
    const all = withDraft(withDraft(withDraft([], draft('a')), draft('b')), draft('a', { words: 'x' }));
    expect(all.map((d) => d.id)).toEqual(['b', 'a']);
    expect(withDraft(all, draft('b', { drawing: [], words: ' ' })).map((d) => d.id)).toEqual(['a']);
  });
  it('that was cleared can still be brought back', () => {
    expect(isEmpty(draft('a', { drawing: [[[0, 0]], 'clear'] }))).toBe(false);
  });
});

it('what is sent has the second of its frame and the lines that stand', () => {
  const reply = replyOf(draft('a', { drawing: [[[0, 0]], 'clear', [[0.5, 0.5]]], words: ' here ' }), 'quay-gate', { seconds: 90, width: 1280, height: 536, sound: true, fps: 24, frames: 2160 });
  expect(reply).toMatchObject({ kind: 'note', thing: 'quay-gate', file: 'a.mp4', words: 'here', title: 'The frame at 0:45', frame: { second: 45.292, lines: [[[0.5, 0.5]]] } });
  expect(isFrame(reply)).toBe(true);
});

it('a drawing alone is something they said', () => {
  expect(saidSomething({ body: '', note: { done: false, marked: 'x.png' } })).toBe(true);
  expect(saidSomething({ body: '', note: { done: false } })).toBe(false);
});

it('a picture is sent without a second, and its draft is never taken for one of a film', () => {
  const picture = { ...draft('p', { file: 'a.png', shape: 1.8 }), second: undefined };
  const reply = replyOf(picture, 'quay-gate', undefined);
  expect(reply).toMatchObject({ title: 'Your drawing', file: 'a.png' });
  expect(reply.kind === 'note' && 'second' in reply.frame!).toBe(false);
  expect([isAt(picture), isAt(picture, 0), isAt(draft('f'), 45.3), isAt(draft('f'))]).toEqual([true, false, true, false]);
});

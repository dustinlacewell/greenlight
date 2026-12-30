import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GRACE, makeLine } from '../src/toast/line.ts';
import { LEAVES, makeToasts } from '../src/toast/toasts.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const words = (t: ReturnType<typeof makeToasts>) => t.list().filter((x) => !x.going).map((x) => x.words);

test('a passing one goes by itself, a standing one stays', () => {
  const t = makeToasts();
  t.tell('a', { words: 'Saved' });
  t.tell('b', { words: 'Offline', stands: true });
  vi.advanceTimersByTime(60_000);
  expect(t.list().map((x) => x.words)).toEqual(['Offline']);
});
test('the same key changes its words where it lies', () => {
  const t = makeToasts();
  t.tell('a', { words: 'one' }); t.tell('b', { words: 'two' }); t.tell('a', { words: 'three' });
  expect(words(t)).toEqual(['three', 'two']);
});
test('told again while it goes, it is there anew and stays its time', () => {
  const t = makeToasts();
  t.tell('a', { words: 'one' }); t.drop('a'); t.tell('a', { words: 'two' });
  vi.advanceTimersByTime(LEAVES + 10);
  expect(words(t)).toEqual(['two']);
});
test('no time passes while it is held', () => {
  const t = makeToasts();
  t.tell('a', { words: 'one' });
  vi.advanceTimersByTime(3900);
  t.hold(true); vi.advanceTimersByTime(60_000);
  expect(words(t)).toEqual(['one']);
  t.hold(false); vi.advanceTimersByTime(1600);
  expect(words(t)).toEqual([]);
});
test('never more than three, and a standing one is not pushed out', () => {
  const t = makeToasts();
  t.tell('s', { words: 's', stands: true });
  for (const k of ['a', 'b', 'c']) t.tell(k, { words: k });
  expect(words(t)).toEqual(['s', 'b', 'c']);
});
test('a line that is back within a moment was never lost', () => {
  const t = makeToasts(); const line = makeLine(t);
  line('film', 'lost'); vi.advanceTimersByTime(GRACE - 100); line('film', 'open'); vi.advanceTimersByTime(GRACE);
  expect(t.list()).toEqual([]);
});
test('two lost lines are told once, and back online only when both are', () => {
  const t = makeToasts(); const line = makeLine(t);
  line('film', 'lost'); line('talk', 'lost'); vi.advanceTimersByTime(GRACE);
  expect(words(t)).toEqual(['Offline. Reconnecting…']);
  line('film', 'open'); expect(words(t)).toEqual(['Offline. Reconnecting…']);
  line('talk', 'open'); expect(words(t)).toEqual(['Back online']);
});
test('leaving the page whose line was lost claims nothing', () => {
  const t = makeToasts(); const line = makeLine(t);
  line('talk', 'lost'); vi.advanceTimersByTime(GRACE); line('talk', 'closed');
  expect(words(t)).toEqual([]);
});

import { expect, it } from 'vitest';
import { piecesOf } from '../src/ui/links.ts';

const links = (text: string) => piecesOf(text).filter((p) => p.to).map((p) => p.to);

it('finds an address and leaves the sentence its own marks', () => {
  expect(piecesOf('See https://example.com/a_b?c=1. Then rest.')).toEqual([
    { text: 'See ' }, { text: 'https://example.com/a_b?c=1', to: 'https://example.com/a_b?c=1' }, { text: '. Then rest.' }]);
  expect(links('(at http://127.0.0.1:8792/director?keys)')).toEqual(['http://127.0.0.1:8792/director?keys']);
  expect(links('https://example.com/Net_(maths)')).toEqual(['https://example.com/Net_(maths)']);
});
it('shows the words of a named link, and gives www its beginning', () => {
  expect(piecesOf('[the film](https://example.com/f)')).toEqual([{ text: 'the film', to: 'https://example.com/f' }]);
  expect(links('www.example.com, two')).toEqual(['https://www.example.com']);
});
it('makes no link of anything else', () => {
  expect(links('javascript:alert(1) [x](javascript:alert(1)) https:// and a/path.md')).toEqual([]);
  expect(piecesOf('')).toEqual([]);
});

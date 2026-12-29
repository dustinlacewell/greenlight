/** Quoting a message: the quote goes with the words, and the page finds the two halves again. */
import { describe, expect, it } from 'vitest';
import type { Said } from '../shared/director.ts';
import { replyIn, replyWords } from '../shared/reply.ts';
import { handed } from '../server/director/hand.ts';
import { rowsOf } from '../src/director/rows.ts';

const to = 'm-8be21d3305aa';
const said = (words: string, more: Partial<Said> = {}): Said => ({ id: 'm-4f0c1b7a92de', at: '2027-03-02 14:05', who: 'patron', words, ...more });

describe('a reply', () => {
  it('carries the quote before its own words', () => {
    const words = replyWords({ to, words: 'The gull is clean.\n\nYou see it at 15:00.' }, 'Too clean.\n\nMake it older.');
    expect(words).toBe('> The gull is clean.\n> You see it at 15:00.\n\nToo clean.\n\nMake it older.');
    expect(replyIn({ words, to })).toEqual({ quote: { to, words: 'The gull is clean.\nYou see it at 15:00.' }, words: 'Too clean.\n\nMake it older.' });
  });
  it('reaches the director with the quote', () => expect(handed(said(replyWords({ to, words: 'At 15:00.' }, 'Good.'), { to }))).toContain('> At 15:00.\n\nGood.'));
  it('of pictures alone has a quote and no words', () => expect(replyIn({ words: replyWords({ to, words: 'Which one?' }, ''), to })).toEqual({ quote: { to, words: 'Which one?' }, words: '' }));
  it('quotes only the beginning of long words', () => expect(replyWords({ to, words: 'a'.repeat(5000) }, 'Yes.').length).toBeLessThan(620));
  it('that begins with a > of its own keeps it', () => expect(replyIn({ words: replyWords({ to, words: 'One.' }, '> two'), to }).words).toBe('> two'));
});
describe('no reply', () => {
  it('is a > somebody typed', () => expect(replyIn({ words: '> 5 seconds' })).toEqual({ words: '> 5 seconds' }));
  it('is a yes to a question', () => expect(replyIn({ words: 'Yes', to, kind: 'answer' })).toEqual({ words: 'Yes' }));
});
it('the row shows the quote and the words apart', () => {
  const row = rowsOf([said('> At 15:00.\n\nGood.', { to })]).at(-1);
  expect(row).toMatchObject({ quote: { to, words: 'At 15:00.' }, parts: [{ is: 'text', text: 'Good.' }] });
});

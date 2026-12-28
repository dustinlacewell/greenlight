import { describe, expect, it } from 'vitest';
import { closeGreen, noteLine } from '../server/write/notes.ts';

describe('a green light taken off again', () => {
  const at = new Date(2026, 11, 26, 18, 0);
  const line = (id: string, words: string) => noteLine({ id, words }, at);
  const text = [line('a', 'Make it: yes please'), line('a', 'too dark'), line('b', 'No: never')].join('\n');
  it('closes its note and no other', () => {
    const out = closeGreen(text, 'a', at).split('\n');
    expect(out[0]).toMatch(/^- \[x\] .*Make it: yes please -> /);
    expect(out.slice(1)).toEqual(text.split('\n').slice(1));
  });
});

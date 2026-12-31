import { expect, it } from 'vitest';
import { makers } from '../server/director/maker.ts';

it('a maker has the tools of the work, and is told to run its order first', () => {
  const { maker } = makers();
  expect(maker.tools).toEqual(expect.arrayContaining(['Bash', 'Read', 'Grep', 'Edit', 'Write', 'SendMessage']));
  expect(maker.prompt).toMatch(/^You are a maker/);
  expect(maker.prompt).toContain('greenlight begin');
});
it('without the page there is no such kind', () => expect(makers('')).toEqual({}));

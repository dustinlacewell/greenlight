import { afterEach, beforeEach, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../shared/folders.ts';
import { anotherRuns, itRuns } from '../server/running.ts';
import { fixture } from './fixture.ts';

let f: ReturnType<typeof fixture>;
beforeEach(() => { f = fixture(); mkdirSync(join(f.root, DIR.cache, 'greenlight'), { recursive: true }); });
afterEach(() => f.remove());
const says = (pid: number) => f.put(`${DIR.cache}/greenlight/site.json`, JSON.stringify({ pid, port: 1, folder: 'x', since: '' }));

it('knows whether another program serves the production', () => {
  expect(anotherRuns(f.root)).toBe(false);
  itRuns(f.root, 1);
  expect(anotherRuns(f.root)).toBe(false);
  says(process.ppid);
  expect(anotherRuns(f.root)).toBe(true);
  // no program has a number this large
  says(2 ** 30);
  expect(anotherRuns(f.root)).toBe(false);
});

/** The site's watch: the command of this repository, started by its place, and gone when the site says stop. */
import type { ChildProcess } from 'node:child_process';
import { expect, it, vi } from 'vitest';
import { greenlightWatch } from '../server/director/inbox/pages.ts';
import { studio } from './command/studio.ts';

const started = vi.hoisted(() => [] as ChildProcess[]);
vi.mock('node:child_process', async (load) => {
  const real = await load<typeof import('node:child_process')>();
  const spawn = (...asked: Parameters<typeof real.spawn>) => {
    const child = real.spawn(...asked);
    started.push(child);
    return child;
  };
  return { ...real, spawn };
});

it('lists what the patron did, with no greenlight on the PATH, and a stop leaves no process', async () => {
  for (const name of ['PATH', 'Path']) vi.stubEnv(name, '');
  for (const name of ['GREENLIGHT_PRODUCTION', 'GREENLIGHT_CONFIG']) vi.stubEnv(name, undefined);
  const { root, put } = studio();
  put('studio/vision/notes.md', '- [ ] 2026-12-02 15:00 | film | slower\n');
  const stop = new AbortController();
  let listed: (words: string[]) => void;
  const first = new Promise<string[]>((done) => { listed = done; });
  const run = greenlightWatch(root, stop.signal, (said) => listed(said.map((one) => one.words)));
  const gone = new Promise((done) => started[0].on('exit', done)); // `once` would give up at the abort
  try {
    expect(await first).toContain('note, film: slower (2026-12-02 15:00)');
  } finally {
    stop.abort();
    await expect(run).rejects.toThrow('abort');
    await gone; // on Windows a folder in which a program still runs can't be removed
    vi.unstubAllEnvs();
  }
}, 60_000);

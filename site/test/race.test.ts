/** The site and `greenlight` give hearts at the same moment: every heart stays, and each waits for the other's lock. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { expect, it } from 'vitest';
import { held } from '../../core/store/lock.ts';
import { setHeart } from '../server/write/heart.ts';
import { pages } from '../shared/folders.ts';

const PYTHON = process.platform === 'win32' ? 'python' : 'python3';
const ROUNDS = 20;

/** A production of its own with these files, and the command in a program of its own that waits for names of files. */
async function both(files: [string, string | Buffer][]) {
  const root = mkdtempSync(join(tmpdir(), 'greenlight-race-'));
  mkdirSync(join(root, 'studio/output/a'), { recursive: true });
  writeFileSync(join(root, 'greenlight.json'), '{}');
  for (const [file, data] of files) writeFileSync(join(root, file), data);
  const command = spawn(PYTHON, [join(import.meta.dirname, 'heart-one.py'), join(import.meta.dirname, '../../src')], {
    cwd: root, env: { ...process.env, GREENLIGHT_PRODUCTION: root }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  const said = createInterface({ input: command.stdout })[Symbol.asyncIterator]();
  const done = async () => { for (;;) { const { value, done } = await said.next(); if (done || value.startsWith('failed')) throw new Error('the command failed'); if (value === 'done') return; } };
  await done();
  return {
    root,
    heart(file: string): Promise<void> { command.stdin.write(`${file}\n`); return done(); },
    hearts: (): string[] => (existsSync(join(root, pages.hearts)) ? JSON.parse(readFileSync(join(root, pages.hearts), 'utf8')) as { file: string }[] : []).map((h) => h.file),
    async end() {
      command.stdin.end();
      if (command.exitCode === null) await once(command, 'exit');
      rmSync(root, { recursive: true, force: true, maxRetries: 10 });
    },
  };
}

it('twenty hearts from each side at once, and none is lost', async () => {
  const rounds = Array.from({ length: ROUNDS }, (_, i) => ({ site: `studio/output/a/site-${i}.mp4`, command: `studio/output/a/command-${i}.png` }));
  // The site's films are large: while it hashes and copies one, the command writes its own heart.
  const two = await both(rounds.flatMap((r, i): [string, string | Buffer][] => [[r.site, Buffer.alloc(8 << 20, i + 1)], [r.command, `picture ${i}`]]));
  try {
    for (const r of rounds) await Promise.all([setHeart(two.root, { file: r.site, on: true }), two.heart(r.command)]);
    expect(two.hearts().sort()).toEqual(rounds.flatMap((r) => [r.site, r.command]).sort());
  } finally { await two.end(); }
}, 120_000);

it('the command waits while the site holds the page', async () => {
  const two = await both([['studio/output/a/one.png', 'one']]);
  try {
    let theirs!: Promise<void>;
    await held(join(two.root, pages.hearts), async () => {
      theirs = two.heart('studio/output/a/one.png');
      await new Promise((r) => setTimeout(r, 1000));
      expect(two.hearts()).toEqual([]);
    });
    await theirs;
    expect(two.hearts()).toEqual(['studio/output/a/one.png']);
  } finally { await two.end(); }
}, 60_000);

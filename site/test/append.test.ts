/** Many write to one feed at once: no line is lost, and none is broken by another. */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { appendLine } from '../../core/store/append.ts';

const WRITERS = 8;
const LINES = 200;
const run = (page: string, who: string) => new Promise<number | null>((done, fail) => {
  spawn(process.execPath, [join(import.meta.dirname, 'append-one.ts'), page, who, String(LINES)], { stdio: ['ignore', 'ignore', 'inherit'] }).on('error', fail).on('exit', done);
});

it('eight programs at once lose no line', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'greenlight-append-'));
  try {
    const page = join(dir, 'room', 'feed.jsonl');
    expect(await Promise.all(Array.from({ length: WRITERS }, (_, i) => run(page, `w${i}`)))).toEqual(Array(WRITERS).fill(0));
    const ids = readFileSync(page, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l).id);
    expect(new Set(ids).size).toBe(WRITERS * LINES);
    expect(ids).toHaveLength(WRITERS * LINES);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 60_000);

it('a page that ends in the middle of a line gets its end first', () => {
  const dir = mkdtempSync(join(tmpdir(), 'greenlight-append-'));
  try {
    const page = join(dir, 'feed.jsonl');
    writeFileSync(page, 'half');
    appendLine(page, 'whole');
    expect(readFileSync(page, 'utf8')).toBe('half\nwhole\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

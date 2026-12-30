import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { studio } from './studio.ts';

/** A folder that is in no production, with one second of black in it. */
function black(): { folder: string; film: string } {
  const folder = mkdtempSync(join(tmpdir(), 'greenlight-films-'));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  const film = join(folder, 'black.mp4');
  spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', film]);
  return { folder, film };
}

it('takes as many files as the work needs', async () => {
  const { call } = studio();
  expect(await call('films', 'beside', 'a.mp4', 'b.mp4')).toMatchObject({ code: 1, err: '`films beside` takes 3 files. greenlight help films' });
});

describe.skipIf(spawnSync('ffmpeg', ['-version']).status !== 0)('where no production is', () => {
  it('says no to a black film', async () => {
    const { folder, film } = black();
    const { code, out } = await studio({ run: spawn, folder }).call('films', 'look-over', film);
    expect(code).toBe(1);
    expect(out).toContain('LOOK  Black: 0.0 to 1.0 s');
    expect(out).toContain('Now watch it whole');
  });

  it('joins pictures without a sound, and tells each strip', async () => {
    const { folder, film } = black();
    const { call } = studio({ run: spawn, folder });
    expect(await call('films', 'sheet', film, join(folder, '0001.jpg'), '--moments', '1')).toMatchObject({ code: 0 });
    const made = join(folder, 'joined.mp4');
    expect((await call('films', 'join', join(folder, '%04d.jpg'), '-', made)).out).toContain('There is no sound in it.');
    expect(existsSync(made)).toBe(true);
    expect((await call('films', 'strips', film, join(folder, 'strips'))).out).toMatch(/^ {3}0\.00 to {4}1\.00 s {2}/);
  }, 30_000);   // four real runs of ffmpeg, on a computer that may be busy
});

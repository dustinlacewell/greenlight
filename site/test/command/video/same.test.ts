/** The old tools and the new on the same tiny films: the same words, the same decoded pictures, the same numbers.
 * The old ones are the Python under `src/`; the rules that the new ones are handed are asked of it too. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as at, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { beside } from '../../../../command/video/beside.ts';
import { facts } from '../../../../command/video/ffmpeg.ts';
import { spawn } from '../../../../command/programs.ts';
import { join } from '../../../../command/video/join.ts';
import { light } from '../../../../command/video/light.ts';
import { lookOver, standing, type Looking } from '../../../../command/video/look-over.ts';
import { peak, room } from '../../../../command/video/loudness.ts';
import { largeMoments, levels, sheet, sheetsOf, soundOf, type Choosing, type InWords, type Sheet } from '../../../../command/video/sheet.ts';
import { cuts, scenes, strips } from '../../../../command/video/strips.ts';
import { figures, fixed, signed } from '../../../../core/formats/numbers.ts';

const source = resolve(import.meta.dirname, '../../../../src');
const works = (program: string, flag: string) => spawnSync(program, [flag]).status === 0;
const python = ['python', 'python3'].find((name) => works(name, '--version'));
const ready = !!python && existsSync(at(source, 'greenlight/video')) && works('ffmpeg', '-version') && works('ffprobe', '-version');

const PRELUDE = `
import contextlib, io, json, sys
from greenlight.core import hearing, looking, moments
from greenlight.disk import Refusal
from greenlight.video import beside, ffmpeg, join, light, look_over, loudness, sheet, strips
given = json.loads(sys.stdin.read())
def out(x): print(json.dumps(x, default=str).replace('-Infinity', '"-inf"'))
`;

/** Runs `code` with the old package in reach; `given` is what was handed in, `out(x)` hands back. */
function old<T>(code: string, ...given: unknown[]): T {
  const done = spawnSync(python!, ['-c', PRELUDE + code], {
    cwd: folder, input: JSON.stringify(given), encoding: 'utf8', maxBuffer: Infinity,
    env: { ...process.env, PYTHONPATH: source, PYTHONDONTWRITEBYTECODE: '1', PYTHONIOENCODING: 'utf-8' },
  });
  if (done.status !== 0) throw new Error(done.stderr);
  return JSON.parse(done.stdout) as T;
}

const looking: Looking = {
  darkSeconds: (values, fps) => old('out(looking.dark_seconds(*given))', values, fps),
  leaps: (values, fps) => old('out(looking.leaps(*given))', values, fps),
  flashes: (values, fps) => old('out(looking.flashes(*given))', values, fps),
  times: (seconds) => old('out(looking.times(*given))', seconds),
  mostFlashes: 3,
};
const choosing: Choosing = {
  pick: (pictures, most, wide) => old('out(moments.pick([bytes(p) for p in given[0]], *given[1:]))', pictures.map((p) => [...p]), most, wide),
  clock: (seconds) => old('out(hearing.clock(*given))', seconds),
};
const inWords: InWords = (...lists) => old('out(hearing.in_words(*given))', ...lists);

/** Every decoded picture and stretch of sound, by hash. */
function hashes(file: string): string {
  const done = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: Infinity });
  if (done.status !== 0) throw new Error(done.stderr);
  return done.stdout;
}

function said(act: () => unknown): string {
  try {
    act();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('nothing was refused');
}

let folder = '';
const path = (name: string) => at(folder, name);
const make = (...args: string[]) => {
  const done = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' });
  if (done.status !== 0) throw new Error(done.stderr);
};
const lavfi = (graph: string) => ['-f', 'lavfi', '-i', graph];

describe.skipIf(!ready)('old and new', { timeout: 120_000 }, () => {
  // moving: a test pattern with a quiet tone. flicker: dark, then red, then white flashes, loud. still: one colour, a silent track.
  const films = ['moving.mp4', 'flicker.mp4', 'still.mp4'];

  beforeAll(() => {
    folder = mkdtempSync(at(tmpdir(), 'same-'));
    make(...lavfi('testsrc2=s=160x90:r=24:d=1'), ...lavfi('sine=300:d=1'), '-af', 'volume=0.8', '-pix_fmt', 'yuv420p', '-shortest', path('moving.mp4'));
    make(...lavfi('color=black:s=160x90:r=24:d=0.7'), ...lavfi('color=red:s=160x90:r=24:d=0.7'),
      ...lavfi("color=black:s=160x90:r=24:d=1.1,geq=lum='if(gt(mod(N\\,6)\\,2)\\,235\\,16)':cb=128:cr=128"),
      ...lavfi('sine=3000:d=2.5'), '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0,format=yuv420p[v];[3]volume=30dB[a]',
      '-map', '[v]', '-map', '[a]', path('flicker.mp4'));
    make(...lavfi('color=gray:s=160x90:r=24:d=1'), ...lavfi('anullsrc=d=1'), '-pix_fmt', 'yuv420p', '-shortest', path('still.mp4'));
    make('-i', path('moving.mp4'), '-an', '-c:v', 'copy', path('mute.mp4'));
    make(...lavfi('sine=300:d=1'), path('tone.wav'));
    make(...lavfi('sine=300:d=2'), path('long.wav'));
    make(...lavfi('sine=300:d=1'), '-af', 'volume=30dB', path('loud.wav'));
    mkdirSync(path('pictures'));
    make('-i', path('moving.mp4'), path('pictures/%04d.png'));
  }, 120_000);

  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  test('numbers are written the same', () => {
    const numbers = [0.25, 0.75, 1.005, 2.5, 12.25, 99.96, 1 / 3, ...Array.from({ length: 200 }, (_, k) => (k + 1) / 16), ...Array.from({ length: 100 }, (_, k) => (k + 1) / 24)];
    expect(numbers.map((x) => [fixed(x, 1), fixed(x, 2), fixed(x, 3), signed(-x, 1), figures(x)]))
      .toEqual(old("out([[f'{x:.1f}', f'{x:.2f}', f'{x:.3f}', f'{-x:+.1f}', f'{x:.3g}'] for x in given[0]])", numbers));
  });

  test('room says the same for every level', () => {
    // As text, so that -0.0 and -inf come through; ffmpeg can say both.
    const tried = [null, '-inf', '-30', '-1.5', '-1.0', '-0.9', '-0.5', '-0.4', '-0.25', '-0.0', '0.0', '3.2', '12.75'];
    expect(tried.map((x) => room(x === null ? null : x === '-inf' ? -Infinity : Number(x))))
      .toEqual(old('out([loudness.room(None if x is None else float(x)) for x in given[0]])', tried));
  });

  test('facts, light, standing, peak and cuts', () => {
    for (const name of [...films, 'mute.mp4', 'tone.wav']) {
      const film = path(name);
      expect(facts(spawn, film), name).toEqual(old('out(ffmpeg.facts(given[0]))', film));
      const level = peak(spawn, film);
      expect(level === -Infinity ? '-inf' : level, name).toEqual(old('out(loudness.peak(given[0]))', film));
      if (name === 'tone.wav') continue;
      expect(light(spawn, film), name).toEqual(old('out(light.light(given[0]))', film));
      expect(standing(spawn, film), name).toEqual(old('out(look_over.standing(given[0]))', film));
      const found = cuts(spawn, film, 0.35);
      expect(found, name).toEqual(old('out(strips.cuts(given[0], .35))', film));
      expect(scenes(found, facts(spawn, film).seconds), name).toEqual(old('out(strips.scenes(*given))', found, facts(spawn, film).seconds));
    }
  });

  test('look over', () => {
    for (const name of [...films, 'mute.mp4'])
      expect(lookOver(spawn, looking, path(name)), name).toEqual(old('out(list(look_over.look_over(given[0])))', path(name)));
    // The clips do reach what there is to see.
    const seen = (name: string) => lookOver(spawn, looking, path(name)).map(([, sentence]) => sentence).join('\n');
    expect(seen('flicker.mp4')).toMatch(/Black:[\s\S]*jumps at[\s\S]*flashes in the second[\s\S]*no room/);
    expect(seen('still.mp4')).toMatch(/Nothing moves at all[\s\S]*nothing in it/);
  });

  test('the sound, in numbers and in words', () => {
    for (const name of films) {
      for (const only of ['anull', 'lowpass=300,lowpass=300']) {
        const before = old<number[]>('out(sheet.levels(*given))', path(name), only);
        const now = levels(spawn, path(name), only);
        expect(now.length, name).toBe(before.length);
        // The two languages have their own log10, which may part in the last bit.
        now.forEach((level, k) => expect(Math.abs(level - before[k]!), `${name} ${k}`).toBeLessThan(1e-12));
      }
      expect(soundOf(spawn, inWords, path(name)), name).toEqual(old('out(sheet.sound_of(given[0]))', path(name)));
    }
    expect(soundOf(spawn, inWords, path('mute.mp4'))).toEqual(['No sound.']);
  });

  test('sheets of moments', () => {
    for (const [name, sheets] of [['moving.mp4', undefined], ['flicker.mp4', 1]] as const) {
      const into = path(`sheets-${name}`);
      const taken = (made: Sheet[]) => made.map(([file, holds]) => [file, holds, hashes(file)]);
      const now = taken(sheetsOf(spawn, choosing, path(name), into, sheets));
      rmSync(into, { recursive: true });
      const made = old<Sheet[]>('out(sheet.sheets_of(*given))', path(name), into, sheets ?? null);
      expect(now.length).toBeGreaterThan(0);
      expect(now, name).toEqual(taken(made));
    }
  });

  test('large moments', () => {
    const into = path('large');
    const taken = (made: Sheet[]) => made.map(([file, holds]) => [file, holds, hashes(file)]);
    mkdirSync(into);
    const now = taken(largeMoments(spawn, path('flicker.mp4'), into));
    rmSync(into, { recursive: true });
    mkdirSync(into);
    const made = old<Sheet[]>('out(sheet.large_moments(*given))', path('flicker.mp4'), into);
    expect(now).toHaveLength(3);
    expect(now).toEqual(taken(made));
  });

  test('one sheet and beside', () => {
    for (const moments of [12, 6]) {
      const out = path('one.jpg');
      const now = [sheet(spawn, path('moving.mp4'), out, moments), hashes(out)];
      rmSync(out);
      expect(now).toEqual([old('out(sheet.sheet(*given))', path('moving.mp4'), out, moments), hashes(out)]);
    }
    const out = path('beside.jpg');
    const now = [beside(spawn, path('flicker.mp4'), path('moving.mp4'), out), hashes(out)];
    rmSync(out);
    expect(now).toEqual([old('out(beside.beside(*given))', path('flicker.mp4'), path('moving.mp4'), out), hashes(out)]);
  });

  test('strips', () => {
    const into = path('strips');
    const taken = (made: [number, number, string][]) => made.map(([from, to, file]) => [from, to, file, hashes(file)]);
    const now = taken([...strips(spawn, path('flicker.mp4'), into)]);
    rmSync(into, { recursive: true });
    const made = old<[number, number, string][]>('out(list(strips.strips(*given)))', path('flicker.mp4'), into);
    expect(now.length).toBeGreaterThan(1);
    expect(now).toEqual(taken(made));
  });

  test('join', () => {
    // The old command reads --fps as a float, so it hands 24.0 on.
    const theirs = `
said = io.StringIO()
with contextlib.redirect_stdout(said): join.join(given[0], given[1], given[2], float(given[3]))
out(said.getvalue().splitlines())`;
    const out = path('joined.mp4');
    for (const sound of ['tone.wav', 'long.wav', '']) {
      const given = [path('pictures/%04d.png'), sound && path(sound), out] as const;
      const now = [join(spawn, ...given, 24), hashes(out)];
      rmSync(out);
      expect(now, sound).toEqual([old(theirs, ...given, 24), hashes(out)]);
      expect(now[0], sound).toHaveLength(sound === 'long.wav' ? 2 : 1);
      rmSync(out);
    }
  });

  test('join refuses a sound without room', () => {
    const out = path('too-loud.mp4'), refused = path('too-loud.no-room.mp4');
    const given = [path('pictures/%04d.png'), path('loud.wav'), out] as const;
    const now = [said(() => join(spawn, ...given, 24)), existsSync(out), hashes(refused)];
    rmSync(refused);
    const theirs = `
try: join.join(*given, 24.0)
except Refusal as no: out(str(no))`;
    expect(now).toEqual([old(theirs, ...given), false, hashes(refused)]);
  });

  test('what is no film is refused in the same words', () => {
    const theirs = (act: string) => old<string>(`
try: ${act}
except Refusal as no: out(str(no))`, path('gone.mp4'), path('pictures/0001.png'), path('nowhere'));
    expect(said(() => sheet(spawn, path('gone.mp4'), path('x.jpg')))).toBe(theirs('sheet.sheet(given[0], "x.jpg")'));
    expect(said(() => sheetsOf(spawn, choosing, path('pictures/0001.png'), path('nowhere')))).toBe(theirs('sheet.sheets_of(given[1], given[2])'));
    expect(said(() => largeMoments(spawn, path('pictures/0001.png'), path('nowhere')))).toBe(theirs('sheet.large_moments(given[1], given[2])'));
  });
});

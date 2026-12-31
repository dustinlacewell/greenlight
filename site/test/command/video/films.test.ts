/** The tools on tiny films that ffmpeg makes here: what they measure, what they say of it, and which pictures they lay together. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join as at, sep } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { beside } from '../../../../command/video/beside.ts';
import { facts } from '../../../../command/video/ffmpeg.ts';
import { spawn } from '../../../../command/programs.ts';
import { join } from '../../../../command/video/join.ts';
import { light } from '../../../../command/video/light.ts';
import { lookOver, standing } from '../../../../command/video/look-over.ts';
import { peak, room } from '../../../../command/video/loudness.ts';
import { largeMoments, levels, sheet, sheetsOf, soundOf, type Choosing, type Sheet } from '../../../../command/video/sheet.ts';
import { cuts, scenes, strips } from '../../../../command/video/strips.ts';
import { clock, inWords } from '../../../../core/rules/hearing.ts';
import * as looking from '../../../../core/rules/looking.ts';
import { pick } from '../../../../core/rules/moments.ts';

const works = (program: string): boolean => spawnSync(program, ['-version']).status === 0;
const choosing: Choosing = { pick, clock };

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

describe.skipIf(!works('ffmpeg') || !works('ffprobe'))('films', { timeout: 120_000 }, () => {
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

  test('room says what is too loud', () => {
    expect([null, -Infinity, -30, -1, -0.9, -0.4, 0, 12.75].map((level) => room(level))).toMatchInlineSnapshot(`
      [
        [
          true,
          "There is no sound in it.",
        ],
        [
          true,
          "There is a sound track, and nothing in it.",
        ],
        [
          true,
          "Loudest point -30.0 dB: room enough.",
        ],
        [
          true,
          "Loudest point -1.0 dB: room enough.",
        ],
        [
          true,
          "Loudest point -0.9 dB: it goes, but it is tight. Aim at -1.5.",
        ],
        [
          false,
          "Loudest point -0.4 dB: no room. Turn the whole sound down by 1.1 dB and nothing else: -af volume=-1.1dB",
        ],
        [
          false,
          "Loudest point +0.0 dB: no room. Turn the whole sound down by 1.5 dB and nothing else: -af volume=-1.5dB",
        ],
        [
          false,
          "Loudest point +12.8 dB: no room. Turn the whole sound down by 14.2 dB and nothing else: -af volume=-14.2dB",
        ],
      ]
    `);
  });

  test('what is measured', () => {
    const round = (values: number[]): number[] => values.map((v) => +v.toFixed(0));
    for (const name of films) {
      const film = path(name), about = facts(spawn, film), found = cuts(spawn, film, 0.35);
      expect({ about, peak: +(peak(spawn, film) ?? NaN).toFixed(0), standing: standing(spawn, film), cuts: found, scenes: scenes(found, about.seconds), light: [...new Set(round(light(spawn, film)))].slice(0, 6) }, name).toMatchSnapshot();
    }
    expect(facts(spawn, path('mute.mp4')).sound).toBe(false);
    expect(peak(spawn, path('still.mp4'))).toBe(-Infinity);
  });

  test('look over', () => {
    const seen = (name: string) => lookOver(spawn, looking, path(name)).map(([good, sentence]) => `${good ? 'ok  ' : 'LOOK'} ${sentence}`).join('\n');
    expect(seen('flicker.mp4')).toMatchInlineSnapshot(`
      "ok   160 x 90, 24 pictures a second, 2.54 seconds
      LOOK Black: 0.0 to 0.7 s
      LOOK Nothing moves at all from 0.0, 0.7 s on
      LOOK The light of the whole picture jumps at 0.7 s. A cut? Or a fault?
      LOOK 4 flashes in the second from 1.4 s. More than 3 can hurt people. This sees only the whole picture: small flashing parts need a real test.
      LOOK Loudest point +12.9 dB: no room. Turn the whole sound down by 14.4 dB and nothing else: -af volume=-14.4dB"
    `);
    expect(seen('still.mp4')).toMatchInlineSnapshot(`
      "ok   160 x 90, 24 pictures a second, 1.00 seconds
      ok   There is something to see in every second.
      LOOK Nothing moves at all from 0.0 s on
      ok   The light never jumps.
      ok   No flashes. This sees only the whole picture: small flashing parts need a real test.
      ok   There is a sound track, and nothing in it."
    `);
    expect(seen('mute.mp4')).toMatchInlineSnapshot(`
      "ok   160 x 90, 24 pictures a second, 1.00 seconds
      ok   There is something to see in every second.
      ok   The picture never freezes.
      ok   The light never jumps.
      ok   No flashes. This sees only the whole picture: small flashing parts need a real test.
      ok   There is no sound in it."
    `);
    expect(seen('moving.mp4')).toMatchInlineSnapshot(`
      "ok   160 x 90, 24 pictures a second, 1.00 seconds
      ok   There is something to see in every second.
      ok   The picture never freezes.
      ok   The light never jumps.
      ok   No flashes. This sees only the whole picture: small flashing parts need a real test.
      ok   Loudest point -14.4 dB: room enough."
    `);
  });

  test('the sound, in numbers and in words', () => {
    const [whole, low] = ['anull', 'lowpass=300,lowpass=300'].map((only) => levels(spawn, path('flicker.mp4'), only));
    expect(whole.length).toBe(low.length);
    expect(whole[1]).toBeGreaterThan(low[1] + 20); // 3000 Hz do not pass
    expect(films.map((name) => soundOf(spawn, inWords, path(name)))).toMatchInlineSnapshot(`
      [
        [
          "0:00.0 to 0:01.0: middling loud, middle pitch",
        ],
        [
          "0:00.0 to 0:02.5: loud, high, like hiss",
        ],
        [
          "No sound.",
        ],
      ]
    `);
    expect(soundOf(spawn, inWords, path('mute.mp4'))).toEqual(['No sound.']);
  });

  /** How wide and high each sheet is, and what it says it holds. */
  const told = (made: Sheet[]) => made.map(([file, holds]) => { const { width, height } = facts(spawn, file); return [basename(file), width, height, holds]; });

  test('sheets of moments', () => {
    expect(told(sheetsOf(spawn, choosing, path('moving.mp4'), path('sheets-moving')))).toMatchInlineSnapshot(`
      [
        [
          "1.jpg",
          1938,
          822,
          "at 0:00.0, 0:00.1, 0:00.2, 0:00.4, 0:00.5, 0:00.6, 0:00.8, 0:00.9",
        ],
      ]
    `);
    expect(told(sheetsOf(spawn, choosing, path('flicker.mp4'), path('sheets-flicker'), 1))).toMatchInlineSnapshot(`
      [
        [
          "1.jpg",
          1938,
          822,
          "at 0:00.0, 0:00.5, 0:01.0, 0:01.4, 0:01.5, 0:01.9, 0:02.0, 0:02.4",
        ],
      ]
    `);
    mkdirSync(path('large'));
    expect(told(largeMoments(spawn, path('flicker.mp4'), path('large')))).toMatchInlineSnapshot(`
      [
        [
          "1.jpg",
          1926,
          1632,
          "six moments, left to right, then the next row",
        ],
        [
          "2.jpg",
          1926,
          1632,
          "six moments, left to right, then the next row",
        ],
        [
          "steps.jpg",
          1926,
          1632,
          "six pictures, a quarter of a second apart: for what has to do with movement",
        ],
      ]
    `);
  });

  test('one sheet, two films beside each other, and strips', () => {
    const size = (file: string) => { const { width, height } = facts(spawn, file); return [width, height]; };
    const out = path('one.jpg');
    expect([12, 6].map((moments) => { sheet(spawn, path('moving.mp4'), out, moments); return size(out); })).toMatchInlineSnapshot(`
      [
        [
          1938,
          822,
        ],
        [
          1938,
          546,
        ],
      ]
    `);
    beside(spawn, path('flicker.mp4'), path('moving.mp4'), out);
    expect(size(out)).toMatchInlineSnapshot(`
      [
        1940,
        376,
      ]
    `);
    expect([...strips(spawn, path('flicker.mp4'), path('strips'))].map(([from, to, file]) => [+from.toFixed(2), +to.toFixed(2), basename(file), ...size(file)])).toMatchInlineSnapshot(`
      [
        [
          0,
          0.71,
          "0000.00-0000.71.jpg",
          1612,
          456,
        ],
        [
          0.71,
          1.42,
          "0000.71-0001.42.jpg",
          1612,
          456,
        ],
        [
          1.42,
          1.67,
          "0001.42-0001.67.jpg",
          1612,
          456,
        ],
        [
          1.67,
          1.92,
          "0001.67-0001.92.jpg",
          1612,
          456,
        ],
        [
          1.92,
          2.17,
          "0001.92-0002.17.jpg",
          1612,
          456,
        ],
        [
          2.17,
          2.54,
          "0002.17-0002.54.jpg",
          1612,
          456,
        ],
      ]
    `);
  });

  test('join', () => {
    const out = path('joined.mp4'), pictures = path('pictures/%04d.png');
    const joined = ['tone.wav', 'long.wav', ''].map((sound) => { const said = join(spawn, pictures, sound && path(sound), out, 24); const { seconds, ...about } = facts(spawn, out); return { said: said.map((line) => line.replaceAll(folder + sep, '')), about, seconds: +seconds.toFixed(1) }; });
    expect(joined).toMatchInlineSnapshot(`
      [
        {
          "about": {
            "fps": 24,
            "height": 90,
            "sound": true,
            "width": 160,
          },
          "said": [
            "joined.mp4: 160 x 90, 1.00 seconds. Loudest point -17.9 dB: room enough.",
          ],
          "seconds": 1,
        },
        {
          "about": {
            "fps": 24,
            "height": 90,
            "sound": true,
            "width": 160,
          },
          "said": [
            "joined.mp4: 160 x 90, 1.00 seconds. Loudest point -17.9 dB: room enough.",
            "The sound is 1.00 seconds longer than the pictures. Does it belong to this cut?",
          ],
          "seconds": 1,
        },
        {
          "about": {
            "fps": 24,
            "height": 90,
            "sound": false,
            "width": 160,
          },
          "said": [
            "joined.mp4: 160 x 90, 1.00 seconds. There is no sound in it.",
          ],
          "seconds": 1,
        },
      ]
    `);
  });

  test('join refuses a sound without room', () => {
    const out = path('too-loud.mp4');
    expect(said(() => join(spawn, path('pictures/%04d.png'), path('loud.wav'), out, 24)).replaceAll(folder + sep, '')).toMatchInlineSnapshot(`
      "too-loud.mp4 was not made. Loudest point +0.3 dB: no room. Turn the whole sound down by 1.8 dB and nothing else: -af volume=-1.8dB
      The refused film: too-loud.no-room.mp4"
    `);
    expect([existsSync(out), existsSync(path('too-loud.no-room.mp4'))]).toEqual([false, true]);
  });

  test('what is no film is refused', () => {
    expect([
      said(() => sheet(spawn, path('gone.mp4'), path('x.jpg'))),
      said(() => sheetsOf(spawn, choosing, path('pictures/0001.png'), path('nowhere'))),
      said(() => largeMoments(spawn, path('pictures/0001.png'), path('nowhere'))),
    ].map((words) => words.replaceAll(folder + sep, ''))).toMatchInlineSnapshot(`
      [
        "ffprobe failed: gone.mp4: No such file or directory",
        "pictures\\0001.png: this has no length, so it is no film.",
        "pictures\\0001.png: this has no length, so it is no film.",
      ]
    `);
  });
});

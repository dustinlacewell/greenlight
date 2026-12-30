/** What ffmpeg is asked, and what the film tools say when it does not answer. No program is run. */
import { sep } from 'node:path';
import { describe, expect, test } from 'vitest';

import { besideArgs } from '../../../../command/video/beside.ts';
import { call, factsArgs, factsOf, ffmpegArgs, raw, rawArgs } from '../../../../command/video/ffmpeg.ts';
import { type Run } from '../../../../command/programs.ts';
import { joinArgs, noRoomName } from '../../../../command/video/join.ts';
import { lightArgs, lightOf } from '../../../../command/video/light.ts';
import { standingArgs } from '../../../../command/video/look-over.ts';
import { peakArgs, peakOf } from '../../../../command/video/loudness.ts';
import { Refused } from '../../../../core/refused.ts';
import { greyArgs, howMany, levelsArgs, levelsOf, sheetArgs, sheetsArgs, stepsArgs, wholeArgs } from '../../../../command/video/sheet.ts';
import { cutsArgs, scenes, stripArgs, stripName } from '../../../../command/video/strips.ts';
import { figures, fixed, signed } from '../../../../core/formats/numbers.ts';
import { slashed, tidy, under } from '../../../../core/formats/paths.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const answers = (status: number, stderr = ''): Run => () => ({ status, stdout: bytes(''), stderr: bytes(stderr) });

describe('the door', () => {
  test('asks ffmpeg and ffprobe', () => {
    expect(ffmpegArgs(['-i', 'a.mp4'])).toEqual(['-hide_banner', '-nostats', '-y', '-i', 'a.mp4']);
    expect(rawArgs('a.mp4', ['-f', 'rawvideo'])).toEqual(['-v', 'error', '-nostdin', '-i', 'a.mp4', '-f', 'rawvideo', '-']);
    expect(factsArgs('a.mp4')).toEqual(['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,avg_frame_rate', '-of', 'json', 'a.mp4']);
  });

  test('reads the facts', () => {
    const said = { format: { duration: '1.5' }, streams: [{ codec_type: 'video', width: 160, height: 90, avg_frame_rate: '30000/1001' }, { codec_type: 'audio' }] };
    expect(factsOf(JSON.stringify(said))).toEqual({ seconds: 1.5, width: 160, height: 90, fps: 30000 / 1001, sound: true });
    expect(factsOf('{"streams": []}')).toEqual({ seconds: 0, width: 0, height: 0, fps: 0, sound: false });
  });

  test('refuses in a sentence', () => {
    expect(() => call(() => null, 'ffprobe', [])).toThrow(new Refused('ffprobe is not installed, and this command needs it. It comes with ffmpeg'));
    expect(() => call(answers(1, 'one\r\ntwo\r\nthree\r\nfour\r\n'), 'ffmpeg', [])).toThrow(new Refused('ffmpeg failed: two\nthree\nfour'));
    expect(() => raw(answers(1, `${'x'.repeat(400)}\n`), 'a.mp4', [])).toThrow(new Refused(`ffmpeg failed: ${'x'.repeat(300)}`));
  });
});

describe('the arguments of each tool', () => {
  test('beside', () => {
    expect(besideArgs({ path: 'a.mp4', seconds: 4 }, { path: 'b.mp4', seconds: 3 }, 'o.jpg', 6)).toEqual(['-i', 'a.mp4', '-i', 'b.mp4', '-filter_complex',
      '[0:v]fps=1.500000:round=up,scale=320:-2,setsar=1,tile=6x1:padding=4:nb_frames=6[r0];' +
      '[1:v]fps=2.000000:round=up,scale=320:-2,setsar=1,tile=6x1:padding=4:nb_frames=6[r1];[r0]pad=iw:ih+16:0:0:white[a];[a][r1]vstack',
      '-frames:v', '1', '-update', '1', 'o.jpg']);
  });

  test('join, with a sound and without', () => {
    const colours = ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
    const film = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16'];
    expect(joinArgs('%04d.png', 's.wav', 'o.mp4', 24)).toEqual(['-framerate', '24', '-i', '%04d.png', '-i', 's.wav', ...colours, ...film,
      '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', 'o.mp4']);
    expect(joinArgs('%04d.png', '', 'o.mp4', 12.5)).toEqual(['-framerate', '12.5', '-i', '%04d.png', ...colours, ...film, '-movflags', '+faststart', 'o.mp4']);
    expect(noRoomName(tidy('a/film.mp4'))).toBe(['a', 'film.no-room.mp4'].join(sep));
    expect(noRoomName('film')).toBe('film.no-room.mp4');
  });

  test('light, standing and peak', () => {
    expect(lightArgs('a.mp4')).toEqual(['-v', 'error', '-i', 'a.mp4', '-an', '-vf',
      'scale=160:-2:out_range=tv,format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-']);
    expect(lightOf('YAVG=16\nYAVG=235\nYAVG=3')).toEqual([0, 1, 0]);
    expect(standingArgs('a.mp4', 0.5)).toEqual(['-i', 'a.mp4', '-an', '-vf', 'freezedetect=n=0.0005:d=0.5', '-f', 'null', '-']);
    expect(peakArgs('a.mp4')).toEqual(['-i', 'a.mp4', '-map', '0:a:0', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']);
    expect(peakOf('  True peak:\n    Peak:       -inf dBFS\n')).toBe(-Infinity);
    expect(peakOf('    Peak:  -3.0 dBFS\n    Peak:   -1.2 dBFS\n')).toBe(-1.2);
    expect(peakOf('nothing')).toBeNull();
  });

  test('sheets and sound', () => {
    expect(greyArgs()).toEqual(['-an', '-vf', 'fps=8,scale=24:10:flags=area,format=gray', '-f', 'rawvideo']);
    expect(sheetsArgs('a.mp4', [0, 7], 'f')).toEqual(['-i', 'a.mp4', '-vf',
      "fps=8,select='eq(n\\,0)+eq(n\\,7)',scale=480:-2,format=yuvj420p,tile=4x3:padding=6", '-fps_mode', 'vfr', 'f/%d.jpg']);
    expect(wholeArgs('a.mp4', 4, 'f')).toEqual(['-i', 'a.mp4', '-vf', 'fps=3.000000:round=up,scale=960:-2,format=yuvj420p,tile=2x3:padding=6', '-frames:v', '2', 'f/%d.jpg']);
    expect(stepsArgs('a.mp4', 4, 's.jpg')).toEqual(['-ss', '1.520', '-i', 'a.mp4', '-vf', 'fps=4,scale=960:-2,format=yuvj420p,tile=2x3:padding=6', '-frames:v', '1', 's.jpg']);
    expect(levelsArgs('anull')).toEqual(['-vn', '-ac', '1', '-af', 'anull', '-ar', '12000', '-f', 's16le']);
    expect(levelsOf(new Uint8Array(1201))).toEqual([10 * Math.log10(1e-9)]);
    expect(sheetArgs('a.mp4', 4, 'o.jpg', 10)).toEqual(['-i', 'a.mp4', '-vf', 'fps=2.500000:round=up,scale=480:-2,format=yuvj420p,tile=4x3:padding=6', '-frames:v', '1', 'o.jpg']);
    expect([1, 20, 21, 32, 33, 1000].map(howMany)).toEqual([3, 3, 4, 4, 5, 10]);
  });

  test('strips', () => {
    expect(cutsArgs('a.mp4', 0.35)).toEqual(['-i', 'a.mp4', '-an', '-vf', "scale=320:-2,select='gt(scene,0.35)',showinfo", '-f', 'null', '-']);
    expect(scenes([2, 1, 1.1, 2.9], 3)).toEqual([[0, 1], [1, 2], [2, 3]]);
    expect(stripName([0, 12.5])).toBe('0000.00-0012.50.jpg');
    expect(stripArgs('a.mp4', [1, 3], 'o.jpg', 8)).toEqual(['-ss', '1.000', '-t', '2.000', '-i', 'a.mp4', '-an', '-vf',
      'fps=4.0000:round=up,scale=400:-2,format=yuvj420p,tile=4x2:padding=4', '-frames:v', '1', '-update', '1', 'o.jpg']);
  });
});

describe('numbers and paths as written', () => {
  test('a half goes to the even one', () => {
    expect([fixed(0.25, 1), fixed(0.75, 1), fixed(2.5, 0), fixed(1.005, 2), fixed(0.125, 2)]).toEqual(['0.2', '0.8', '2', '1.00', '0.12']);
    expect([signed(-0, 1), signed(0, 1), signed(-1.25, 1)]).toEqual(['-0.0', '+0.0', '-1.2']);
    expect([figures(24), figures(30000 / 1001), figures(12.25), figures(99.96)]).toEqual(['24', '30', '12.2', '100']);
  });

  test('paths', () => {
    expect(tidy('./a//b/../c/')).toBe(['a', 'b', '..', 'c'].join(sep));
    expect(under('.', 'x.jpg')).toBe('x.jpg');
    expect(slashed(under('a', 'x.jpg'))).toBe('a/x.jpg');
  });
});

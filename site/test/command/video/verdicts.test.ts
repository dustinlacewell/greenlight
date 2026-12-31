/** What the film tools say of what ffmpeg answered. No program is run: the answers are handed in. */
import { writeFileSync, existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as at } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { type Run } from '../../../../command/programs.ts';
import { join, noRoomName } from '../../../../command/video/join.ts';
import { room } from '../../../../command/video/loudness.ts';
import { lookOver } from '../../../../command/video/look-over.ts';
import * as looking from '../../../../core/rules/looking.ts';
import { Refused } from '../../../../core/refused.ts';

const bytes = (text: string) => new TextEncoder().encode(text);

/** An ffmpeg that finds these values in a film of two seconds, and writes the file it is asked to make. */
function machine({ peak = '-6.0', light = 120, sound = true, soundSeconds = 2, still = '' } = {}): Run {
  return (program, args) => {
    const file = args.at(-1)!;
    if (program === 'ffprobe') {
      const streams = [{ codec_type: 'video', width: 160, height: 90, avg_frame_rate: '24/1' }, ...(sound ? [{ codec_type: 'audio' }] : [])];
      return { status: 0, stdout: bytes(JSON.stringify({ format: { duration: String(file.endsWith('.wav') ? soundSeconds : 2) }, streams })), stderr: bytes('') };
    }
    const says = args.join(' ');
    if (says.includes('+faststart')) writeFileSync(file, 'a film');
    const out = says.includes('signalstats') ? `lavfi.signalstats.YAVG=${light}\n`.repeat(48) : '';
    const err = says.includes('ebur128') ? `  True peak:\n    Peak:       ${peak} dBFS\n` : says.includes('freezedetect') ? still : '';
    return { status: 0, stdout: bytes(out), stderr: bytes(err) };
  };
}
function folder(): string {
  const made = mkdtempSync(at(tmpdir(), 'greenlight-video-'));
  onTestFinished(() => rmSync(made, { recursive: true, force: true }));
  return made;
}

describe('the room of the loudest point', () => {
  test('none above -0.5 dB, tight above -1', () => {
    expect([null, -Infinity, -0.4, -0.7, -1].map((level) => room(level)[0])).toEqual([true, true, false, true, true]);
    expect(room(-0.4)[1]).toBe('Loudest point -0.4 dB: no room. Turn the whole sound down by 1.1 dB and nothing else: -af volume=-1.1dB');
    expect(room(-0.7)[1]).toContain('it is tight');
  });
});

describe('join', () => {
  test('a film that passed takes its place, and a sound of another length is told', () => {
    const out = at(folder(), 'film.mp4');
    const said = join(machine({ soundSeconds: 3 }), 'f/%04d.png', 's.wav', out, 24);
    expect(said).toEqual([`${out}: 160 x 90, 2.00 seconds. Loudest point -6.0 dB: room enough.`, 'The sound is 1.00 seconds longer than the pictures. Does it belong to this cut?']);
    expect([existsSync(out), existsSync(noRoomName(out))]).toEqual([true, false]);
  });
  test('a refused film lies beside the old one, which stays', () => {
    const out = at(folder(), 'film.mp4');
    writeFileSync(out, 'the old film');
    expect(() => join(machine({ peak: '0.0' }), 'f/%04d.png', 's.wav', out, 24)).toThrow(Refused);
    expect([readFileSync(out, 'utf8'), readFileSync(noRoomName(out), 'utf8')]).toEqual(['the old film', 'a film']);
  });
});

describe('look-over', () => {
  test('a film with nothing wrong', () => {
    const found = lookOver(machine(), looking, 'a.mp4');
    expect(found.every(([good]) => good)).toBe(true);
    expect(found[0][1]).toBe('160 x 90, 24 pictures a second, 2.00 seconds');
  });
  test('names the seconds that are black or stand still, and a sound without room', () => {
    const found = lookOver(machine({ light: 16, peak: '-0.1', still: 'freeze_start: 0.5\n' }), looking, 'a.mp4');
    expect(found.filter(([good]) => !good).map(([, said]) => said.split(':')[0])).toEqual(['Black', 'Nothing moves at all from 0.5 s on', 'Loudest point -0.1 dB']);
  });
});

/** One length for a shot on every page: the film's own, a plan told as a plan, never "0:00"; and one sum of what is made. */
import { setTimeout as wait } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { headLength, length, listLength, madeSeconds } from '../shared/length.ts';
import type { Media, Shot, State } from '../shared/types.ts';
import { lengths, mp4Seconds } from '../server/media/lengths.ts';
import { assemble } from '../server/model/assemble.ts';
import { reelOf, secondsOf } from '../src/film/reel.ts';
import { NO_FILM } from '../src/no-film.ts';
import { headOf } from '../src/shell/head-of.ts';
import { fixture } from './fixture.ts';

const film = (path: string, seconds?: number, more: Partial<Media> = {}): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt: 1, seconds, ...more });
const still = (path: string): Media => ({ path, kind: 'image', mtime: 1, size: 1, shownAt: 2 });
const shot = (id: string, seconds: number, media: Media[] = [], more: Partial<Shot> = {}): Shot =>
  ({ id, name: `The ${id}`, seconds, state: 'test', line: '', media, pages: [], ...more });
const scene = (...shots: Shot[]) => ({ id: 'opening', name: 'The opening', seconds: 180, domain: 'opening', knows: '', shots, shelf: [] });

describe('the head of a shot\'s page', () => {
  it('tells the film on screen, not the plan', () => expect(headLength(shot('door', 75), film('edge.mp4', 91))).toBe('1:31'));
  it('says nothing for a still, and nothing for a film whose length is not known', () => {
    expect(headLength(shot('wall', 75), still('wall.png'))).toBe('');
    expect(headLength(shot('wall', 75), film('half-written.mp4'))).toBe('');
  });
  it('tells the plan where nothing is on screen', () => expect(headLength(shot('door', 75))).toBe('about 1:15'));
  it('is so on the phone, beside the scene', () => {
    const state = { title: 'T', sections: [{ id: 's', name: 'S', scenes: [scene(shot('door', 75))] }] } as unknown as State;
    const route = { view: 'shot', id: 'door', query: new URLSearchParams() } as unknown as Parameters<typeof headOf>[1];
    expect(headOf(state, route, film('edge.mp4', 91)).line).toBe('The opening · 1:31');
    expect(headOf(state, route, still('a.png')).line).toBe('The opening');
  });
});

describe('a shot in a list', () => {
  it('has the length of the film it is known by', () => expect(listLength(shot('rope', 60), film('rope.mp4', 20))).toBe('0:20'));
  it('has the length of its film though a newer still stands for it', () => {
    const wall = still('wall.png');
    expect(listLength(shot('wall', 0, [wall, film('wall.mp4', 60.3)]), wall)).toBe('1:00');
  });
  it('never has the length of a trial they have not had', () => {
    const wall = still('wall.png');
    expect(listLength(shot('wall', 75, [wall, film('try.mp4', 3, { shownAt: undefined })]), wall)).toBe('about 1:15');
  });
  it('has its plan, told as a plan, and never 0:00', () => {
    expect(listLength(shot('door', 75))).toBe('about 1:15');
    expect(listLength(shot('door', 0))).toBe('');
    expect(listLength(shot('door', 0.2))).toBe('');
  });
});

describe('what is made', () => {
  const scenes = [
    scene(shot('a', 75, [film('new.mp4', 50, { shownAt: 9 }), film('loved.mp4', 91, { grade: 'loved' })]), shot('b', 40), shot('c', 30, [film('no.mp4', 30, { grade: 'refused' })])),
    scene(shot('d', 60, [film('d.mp4', 20)]), shot('again', 60, [film('d.mp4', 20)]), shot('gone', 60, [film('gone.mp4', 20)], { state: 'dropped' })),
  ];
  it('is one film of each shot: no plan, nothing refused, nothing dropped, nothing twice', () => expect(madeSeconds(scenes)).toBe(111));
  it('is as long as what "Play what there is" plays', () => expect(secondsOf(reelOf(NO_FILM, scenes))).toBe(madeSeconds(scenes)));
  it('is nothing for a film with no shots', () => expect(length(madeSeconds([]))).toBe('0:00'));
});

describe('the lengths of the films, on the server', () => {
  const named = (name: string, ...parts: Buffer[]) => {
    const body = Buffer.concat(parts);
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length + 8);
    head.write(name, 4, 'latin1');
    return Buffer.concat([head, body]);
  };
  const header = (perSecond: number, all: number) => {
    const b = Buffer.alloc(100);
    b.writeUInt32BE(perSecond, 12);
    b.writeUInt32BE(all, 16);
    return named('mvhd', b);
  };
  const longHeader = (perSecond: number, all: number) => {
    const b = Buffer.alloc(112);
    b[0] = 1;
    b.writeUInt32BE(perSecond, 20);
    b.writeBigUInt64BE(BigInt(all), 24);
    return named('mvhd', b);
  };
  const seconds = (file: Buffer) => mp4Seconds(async (from, bytes) => file.subarray(from, from + bytes), file.length);
  it('are read from the header, wherever it stands in the file', async () => {
    expect(await seconds(Buffer.concat([named('ftyp', Buffer.alloc(12)), named('moov', header(600, 54600)), named('mdat', Buffer.alloc(50))]))).toBe(91);
    expect(await seconds(Buffer.concat([named('ftyp', Buffer.alloc(12)), named('mdat', Buffer.alloc(5000)), named('moov', named('udta'), longHeader(1000, 7000))]))).toBe(7);
  });
  it('are not guessed for a file half written, empty, or no film', async () => {
    const whole = Buffer.concat([named('ftyp', Buffer.alloc(12)), named('moov', header(600, 54600))]);
    expect(await Promise.all([whole.subarray(0, 60), whole.subarray(0, 25), Buffer.alloc(0), Buffer.from('0123456789'), Buffer.alloc(64), named('moov', header(0, 0))].map(seconds)))
      .toEqual(Array(6).fill(undefined));
  });
  it('are read once for each state of a file, a few at a time, and each is told', async () => {
    let asked = 0;
    let now = 0;
    let most = 0;
    let told = 0;
    const of = lengths('/work/x', () => told++, async () => { asked++; most = Math.max(most, ++now); await wait(5); now--; return 12; });
    const files = Array.from({ length: 9 }, (_, i) => ({ path: `${i}.mp4`, mtime: 1, size: 1 }));
    expect(files.map(of)).toEqual(files.map(() => undefined));
    files.map(of);
    await wait(100);
    expect(files.map(of)).toEqual(files.map(() => 12));
    expect([asked, most, told]).toEqual([9, 4, 9]);
  });
  it('keep the old one of a changed film until the new one is read', async () => {
    let next = 10;
    const of = lengths('/work/x', () => {}, async () => next);
    of({ path: 'a', mtime: 1, size: 1 });
    await wait(5);
    next = 20;
    expect(of({ path: 'a', mtime: 2, size: 1 })).toBe(10);
    await wait(5);
    expect(of({ path: 'a', mtime: 2, size: 1 })).toBe(20);
  });
  it('are nothing for a file that is not there, and nobody is told', async () => {
    let told = 0;
    const of = lengths('/work/x', () => told++);
    of({ path: 'no-such.mp4', mtime: 1, size: 9 });
    await wait(50);
    expect([of({ path: 'no-such.mp4', mtime: 1, size: 9 }), told]).toEqual([undefined, 0]);
  });
  it('stand on every film of a shot, and on no still', () => {
    const { root, remove } = fixture();
    const door = assemble(root, new Date(), () => 91).sections[0].scenes[0].shots[0];
    expect(door.media.map((m) => [m.kind, m.seconds]).sort()).toEqual([['image', undefined], ['video', 91]]);
    expect(door.best && door.media.includes(door.best)).toBe(true);
    remove();
  });
});

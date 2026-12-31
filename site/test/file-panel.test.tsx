/** Beside a file that is opened large: a remark on a loose picture stands as a post and can be answered, and a pin goes out with its point. From the harbour film. */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const never = { matches: false, addEventListener() {}, removeEventListener() {} };
  const document = { createElement: () => ({ pause() {}, load() {}, addEventListener() {}, removeEventListener() {}, removeAttribute() {} }), addEventListener() {}, removeEventListener() {}, querySelector: () => null };
  Object.assign(globalThis, { document, window: { addEventListener() {}, removeEventListener() {}, matchMedia: () => never }, matchMedia: () => never, location: { hostname: '127.0.0.1', pathname: '/', search: '' } });
});
/** It is drawn once: what it would listen to is read as it stands. */
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return { ...react, useSyncExternalStore: <T,>(on: (f: () => void) => () => void, get: () => T) => react.useSyncExternalStore(on, get, get) };
});
const posted = vi.hoisted(() => [] as [string, Record<string, unknown>][]);
vi.mock('../src/api.ts', async (original) => ({ ...await original<typeof import('../src/api.ts')>(), post: async (door: string, body: Record<string, unknown>) => { posted.push([door, body]); } }));

import { assemble } from '../server/model/assemble.ts';
import { addNote } from '../server/write/notes.ts';
import { keep } from '../src/deck/kept.ts';
import { Answered } from '../src/desk/Answered.tsx';
import { subjectOfFile } from '../src/desk/judge/subject.ts';
import { indexOf } from '../src/film-index.ts';
import { useSend } from '../src/room/useSend.ts';
import { factsOf } from '../src/things/file-facts.ts';
import { FilePanel } from '../src/things/FilePanel.tsx';
import { FileStage } from '../src/things/file-stage.ts';
import { HereProvider } from '../src/things/here.tsx';
import { letterOf } from '../src/threads/send.ts';
import { threadsIn } from '../src/threads/useThreads.ts';
import type { Steering } from '../src/steering.ts';
import { fixture, PNG } from './fixture.ts';

const FILE = 'cache/_harbour/st1/middle.png';
const { root, put, remove } = fixture();
put(FILE, PNG);
await addNote(root, { id: 'film', words: 'The gulls are too large', file: FILE, named: true }, new Date(2026, 11, 27, 5, 3));
afterAll(remove);

const steering = { say() {}, fail() {} } as unknown as Steering;
const read = () => { const film = assemble(root); return { film, index: indexOf(film), steering }; };
const drawn = (node: ReactNode) => renderToStaticMarkup(createElement(HereProvider, { value: read() }, node));
const panel = (more: object = {}) => { const { film, index } = read(); return drawn(createElement(FilePanel, { facts: factsOf(FILE, film, index), ...more })); };

describe('a remark on a loose picture', () => {
  it('stands beside it with who and when, and can be answered', () => {
    const page = panel();
    expect(page).toMatch(/<b>You<\/b>.*<time>.*5:03.*<\/time>.*The gulls are too large.*class="th-reply">Reply</s);
    expect(page).not.toMatch(/class="sp-of"|<b>Nothing/);
    expect(page).toContain('class="sp-write"');
  });
  it('takes an answer into the same post', async () => {
    const [thread] = threadsIn(read().film).filter((t) => t.file === FILE);
    const { door, body } = letterOf(thread, thread.first, { words: 'Smaller, then', pictures: [] });
    expect([door, body]).toMatchObject(['note', { id: 'film', file: FILE, named: true }]);
    await addNote(root, body as Parameters<typeof addNote>[1], new Date(2026, 11, 27, 5, 4));
    const posts = threadsIn(read().film).filter((t) => t.file === FILE);
    expect([posts.length, posts[0].rest.length]).toEqual([1, 1]);
    expect(panel()).toContain('Smaller, then');
  });
  it('has no pen in the box: the button to draw stands under the picture', () => {
    expect(panel()).not.toContain('sp-pen');
  });
  it('is not said to wait for an answer', () => {
    const { film, index } = read();
    const own = film.entries.find((e) => e.note?.file === FILE)!;
    expect(panel() + drawn(createElement(Answered, { e: own, film, index }))).not.toMatch(/answered/i);
  });
});

describe('a point on a picture', () => {
  it('is shown in the box, and goes out with the words', async () => {
    const box = `note:${FILE}`;
    keep(box, 'This one');
    expect(panel({ mark: { file: FILE, x: 0.25, y: 0.75 }, onUnmark() {} })).toContain('On your point');
    const { film, index } = read();
    const media = factsOf(FILE, film, index).media;
    let send!: () => Promise<void>;
    const Box = () => {
      ({ send } = useSend({ film, index, box, subject: { ...subjectOfFile(FILE, index), media, thing: 'film' }, stage: new FileStage(media, box, true), steering, onSent: () => {}, point: { x: 0.25, y: 0.75 } }));
      return null;
    };
    drawn(createElement(Box));
    await send();
    expect(posted).toMatchObject([['note', { id: 'film', words: 'This one', file: FILE, x: 0.25, y: 0.75, named: true }]]);
  });
});

/** An element in the state of the film: its versions, and all that is said about it, which hangs on its id and its places. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { addComment } from '../server/write/feed.ts';
import { setCut } from '../server/write/cut.ts';
import { setHeart } from '../server/write/heart.ts';
import { addNote } from '../server/write/notes.ts';
import { changeTimeline } from '../server/write/timeline.ts';
import { pages } from '../shared/folders.ts';
import { join as whole, split } from '../shared/split.ts';
import { currentOf, shotVersions } from '../shared/takes.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
afterAll(f.remove);

const FOG = 'studio/output/elements/harbour-fog';
const FILM = `${FOG}/fog-1.mp4`;
const STILL = `${FOG}/fog-still.png`;
const BOTH = 'studio/output/opening/quay-gate/door.mp4';
const list = () => JSON.parse(readFileSync(join(f.root, pages.timeline), 'utf8'));
const element = (id: string, name: string, more: object = {}) =>
  ({ id, name, line: `${name} by itself.`, where: [`studio/output/elements/${id}`], ...more });

const film = list();
film.sections[0].scenes[0].shots[0].uses = ['harbour-fog'];
film.sections[0].scenes[0].shots[1].uses = ['harbour-fog', 'nothing'];
film.elements = [element('harbour-fog', 'Harbour fog'), element('water', 'Water', { where: [BOTH] })];
f.put(pages.timeline, JSON.stringify(film, null, 1));
f.put(FILM, 'fog');
f.put(STILL, PNG);
f.put(`${FOG}/idea.md`, '# The fog\n\nIt parts round a mast.\n');
// A post in a shot's room, of a film of the element.
f.put('studio/areas/opening/quay-gate/room/feed.jsonl', `${JSON.stringify({ id: 'fog-1', when: '2026-12-26T17:00:00', who: 'fog', what: 'post', words: 'first fog', file: FILM })}\n`);
f.put(pages.sent, `# Shown\n\n- 2026-12-26 17:00 | \`${FILM}\` | 1b5cfa | The fog\n- 2026-12-26 17:00 | \`${BOTH}\` | 1b5cfa | A move\n`);

const fog = () => assemble(f.root).elements.find((e) => e.id === 'harbour-fog')!;
const about = () => assemble(f.root).entries.filter((e) => e.links.includes('harbour-fog'));

describe('an element', () => {
  it('has its films and pictures, its face, its pages and the length of its films', () => {
    const [e] = assemble(f.root, new Date(), () => 4).elements;
    expect(e.media.map((m) => [m.path, m.seconds])).toEqual([[FILM, 4], [STILL, undefined]]);
    expect(e.best?.path).toBe(FILM);
    expect(e.pages.map((p) => p.title)).toEqual(['The fog']);
    expect(e).not.toHaveProperty('where');
  });

  it('is used by two shots, and each says it', () => {
    const shots = assemble(f.root).sections[0].scenes[0].shots;
    expect(shots.map((s) => s.uses)).toEqual([['harbour-fog'], ['harbour-fog']]);
  });

  it('waits for their word under its own id', () =>
    expect(assemble(f.root).waiting.find((w) => w.file === FILM)?.thing).toBe('harbour-fog'));

  it('can have options to choose from, told under its own name', () => {
    const g = fixture();
    g.put(pages.timeline, JSON.stringify(film));
    for (const n of [1, 2]) g.put(`${FOG}/option-${n}.png`, PNG);
    g.put(pages.sent, `# Shown\n\n${[1, 2].map((n) => `- 2026-12-26 17:00 | \`${FOG}/option-${n}.png\` | ${n}b5cfa | Option ${n}: a fog`).join('\n')}\n`);
    expect(assemble(g.root).waiting).toContainEqual(expect.objectContaining({ type: 'choice', title: 'Harbour fog: 2 to choose from', thing: 'harbour-fog' }));
    g.remove();
  });

  it('is told everything that lies at its places or names its id', async () => {
    await addNote(f.root, { id: 'harbour-fog', words: 'lower' });
    await addNote(f.root, { id: 'film', words: 'the grey rolls', file: FILM, named: true });
    await addComment(f.root, { of: 'fog-1', words: 'yes, this' });
    const state = assemble(f.root);
    expect(about().map((e) => e.kind).sort()).toEqual(['patron', 'patron', 'shown']);
    expect(state.feed.map((e) => e.links)).toEqual([['quay-gate', 'harbour-fog'], ['quay-gate', 'harbour-fog']]);
  });

  it('links a file that lies under a shot and under it to both', () =>
    expect(assemble(f.root).entries.find((e) => e.kind === 'shown' && e.file === BOTH)?.links).toEqual(['quay-gate', 'water']));

  it('keeps versions, hearts, comments and links under another name', async () => {
    await setHeart(f.root, { file: FILM, on: true });
    const [was, said, state] = [fog(), about().map((e) => e.id), assemble(f.root)];
    await changeTimeline(f.root, { op: 'setElement', id: 'harbour-fog', name: 'Sea mist' });
    const after = assemble(f.root);
    expect(fog()).toEqual({ ...was, name: 'Sea mist', was: ['Harbour fog'] });
    expect(about().map((e) => e.id)).toEqual(said);
    expect(after.hearts).toEqual(state.hearts);
    expect(after.feed).toEqual(state.feed);
  });

  it('can have the film of its current version chosen, but lies in no clip', async () => {
    const order = (shot: string, stands: Record<string, string>) => ({ scenes: [{ id: 'one', name: 'One', clips: shot ? [{ id: 'x', shot }] : [] }], stands, stamp: '' });
    await expect(setCut(f.root, order('harbour-fog', {}))).rejects.toThrow('no such shot');
    await expect(setCut(f.root, order('', { 'harbour-fog': BOTH }))).rejects.toThrow('Only a version');
    await setCut(f.root, order('', { 'harbour-fog': FILM }));
    expect(assemble(f.root).cut.stands).toEqual({ 'harbour-fog': FILM });
  });

  it('can have a picture or a sound as its current version, and a shot only a film', async () => {
    const SOUND = `${FOG}/fog.wav`;
    f.put(SOUND, 'hiss');
    f.put(pages.sent, `${readFileSync(join(f.root, pages.sent), 'utf8')}- 2026-12-26 18:00 | \`${STILL}\` | 2b5cfa | Still\n- 2026-12-26 18:00 | \`${SOUND}\` | 3b5cfa | Hiss\n`);
    for (const file of [STILL, SOUND]) {
      const stamp = assemble(f.root).cut.stamp;
      await setCut(f.root, { scenes: [], stands: { 'harbour-fog': file }, stamp });
      expect(currentOf(fog(), assemble(f.root).cut.stands)?.path).toBe(file);
    }
    const stamp = assemble(f.root).cut.stamp;
    await expect(setCut(f.root, { scenes: [], stands: { 'quay-gate': 'studio/output/opening/quay-gate/door.png' }, stamp })).rejects.toThrow('Only a version');
  });

  it('has a sound for its face where it is nothing else, and no test for its current version', () => {
    const g = fixture();
    g.put(pages.timeline, JSON.stringify({ sections: [], elements: [element('gulls', 'Gull calls'), element('study', 'Study')] }));
    g.put('studio/output/elements/gulls/gulls.wav', 'gulls');
    g.put('studio/output/elements/study/try.png', PNG);
    const [gulls, study] = assemble(g.root).elements;
    expect(gulls.best?.kind).toBe('audio');
    expect([study.best?.kind, currentOf(study, {}), shotVersions(study, {})]).toEqual(['image', undefined, []]);
    g.remove();
  });

  it('gets its pages over with the long words', () => {
    const state = assemble(f.root);
    const { first, words } = split(state);
    expect(first.elements[0].pages[0].text).toBe('');
    expect(whole(first, words).elements).toEqual(state.elements);
  });
});

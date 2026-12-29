/** What waits for their word: every showing is asked about until it is judged, or a later one of its kind takes its place. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { inShowingOrder } from '../src/deck/cards.ts';
import type { Card } from '../src/deck/cards.ts';
import { askedOf } from '../src/desk/judge/queue.ts';
import { assemble } from '../server/model/assemble.ts';
import { standingShowings } from '../server/model/day.ts';
import type { Entry } from '../shared/types.ts';
import { fixture, PNG } from './fixture.ts';

const DIR = 'studio/output/opening/quay-gate';
const made: (() => void)[] = [];
afterAll(() => made.forEach((remove) => remove()));

/** What waits of the quay gate, as the deck orders it, after these were shown: [hour, file, note]. */
function waits(shown: [string, string, string?][], judged: string[] = []): string[] {
  const f = fixture();
  made.push(f.remove);
  for (const [, file] of shown) f.put(`${DIR}/${file}`, file.endsWith('.png') ? PNG : '01');
  f.put('studio/verdicts/sent.md', `# Shown\n\n${shown.map(([hour, file, note]) => `- 2026-12-26 ${hour} | \`${DIR}/${file}\` | 0b5cfa | ${note ?? 'A look'}\n`).join('')}`);
  f.put('studio/verdicts/opening.md', judged.map((file) => `## A look\n- **the work:** \`${DIR}/${file}\`\n- **words:** "yes" (2026-12-26 19:00; typed)\n- **verdict:** liked\n`).join('\n'));
  const rows = assemble(f.root).waiting.filter((w) => w.type === 'showing' && w.thing === 'quay-gate');
  return inShowingOrder(rows).map((w) => w.title);
}

describe('what waits for their word', () => {
  it('a still shown after a film does not take it away', () => {
    expect(waits([['13:56', 'film.mp4'], ['14:10', 'still.png']])).toEqual(['film.mp4', 'still.png']);
    expect(waits([['13:00', 'film.mp4'], ['17:00', 'still.png']])).toEqual(['film.mp4', 'still.png']);
  });
  it('two stills within 30 minutes both wait, the oldest first', () => {
    expect(waits([['14:00', 'one.png'], ['14:30', 'two.png']])).toEqual(['one.png', 'two.png']);
    expect(waits([['14:00', 'one.png'], ['14:00', 'two.png']])).toEqual(['one.png', 'two.png']);
  });
  it('a still two hours later takes the place of the earlier one, and of no film', () => {
    expect(waits([['12:00', 'film.mp4'], ['12:00', 'one.png'], ['14:00', 'two.png']])).toEqual(['film.mp4', 'two.png']);
  });
  it('a judged one leaves and the other stays', () => {
    expect(waits([['14:00', 'one.png'], ['14:10', 'two.png']], ['two.png'])).toEqual(['one.png']);
    // A later one takes the place of the earlier also when it is judged itself.
    expect(waits([['12:00', 'one.png'], ['14:00', 'two.png']], ['two.png'])).toEqual([]);
  });
});

describe('films that belong to a whole part of the film, and to no shot of it', () => {
  const DAY = Date.UTC(2026, 11, 28);
  const shown = (hours: number, file: string) => ({ kind: 'shown', ts: DAY + hours * 3_600_000, file: `studio/output/garden/${file}`, links: ['garden'] }) as unknown as Entry;
  const stand = (...entries: Entry[]) => standingShowings(entries, new Set(['quay-gate'])).map((e) => e.file!.split('/').at(-1));
  it('push no other film out, however much later', () => {
    expect(stand(shown(9, 'board/heart-gull-1.mp4'), shown(13, 'bell/bell-gull-2.mp4'))).toEqual(['bell-gull-2.mp4', 'heart-gull-1.mp4']);
    expect(stand(shown(9, 'board/heart-gull-1.mp4'), shown(13, 'board/tree-gull-1.mp4'))).toEqual(['tree-gull-1.mp4', 'heart-gull-1.mp4']);
  });
  it('take the place of their own earlier version', () => {
    expect(stand(shown(9, 'bell/bell-gull-1.mp4'), shown(13, 'bell/bell-gull-2.mp4'))).toEqual(['bell-gull-2.mp4']);
  });
});

describe('a shot that took older tries into itself', () => {
  const OLD = 'studio/output/opening/first-tries';
  /** The quay gate with `first-tries` as one of its pieces: three options were offered there, then these films of the gate came. */
  function after(later: string[], judged: string[]): string[] {
    const f = fixture();
    made.push(f.remove);
    const film = JSON.parse(readFileSync(join(f.root, 'studio/vision/timeline.json'), 'utf8'));
    const shot = film.sections[0].scenes[0].shots.find((s: { id: string }) => s.id === 'quay-gate');
    shot.pieces = [{ name: 'First tries', where: [OLD] }];
    f.put('studio/vision/timeline.json', JSON.stringify(film));
    const options = [1, 2, 3].map((n) => `${OLD}/${n}.mp4`);
    for (const file of [...options, ...later]) f.put(file, '01');
    f.put('studio/verdicts/sent.md', `# Shown\n\n${[...options.map((file, i) => `- 2026-12-26 12:00 | \`${file}\` | 0b5cfa | Option ${i + 1}: A try.`), ...later.map((file) => `- 2026-12-27 12:00 | \`${file}\` | 0b5cfa | The gate.`)].join('\n')}\n`);
    f.put('studio/verdicts/opening.md', judged.map((file) => `## A look\n- **the work:** \`${file}\`\n- **words:** "yes" (2026-12-27 19:00; typed)\n- **verdict:** loved\n`).join('\n'));
    return assemble(f.root).waiting.filter((w) => w.thing === 'quay-gate' || w.file?.startsWith(OLD)).map((w) => `${w.type} ${w.file}`);
  }
  const gate = `${DIR}/gate.mp4`;
  it('asks about the options as one choice of that shot', () => expect(after([], [])).toEqual([`choice ${OLD}/1.mp4`]));
  it('and still does while the newer film has no verdict', () => expect(after([gate], [])).toEqual([`choice ${OLD}/1.mp4`, `showing ${gate}`]));
  it('but no longer once a newer film of the shot was judged', () => expect(after([gate], [gate])).toEqual([]));
});

it('a shot that is only planned asks nothing, a concept does', () => {
  const asks = (state: string) => {
    const f = fixture();
    made.push(f.remove);
    const film = JSON.parse(readFileSync(join(f.root, 'studio/vision/timeline.json'), 'utf8'));
    film.sections[0].scenes[0].shots.push({ id: 'low-tide', name: 'Low tide', state, line: 'The sea is gone.', where: [] });
    f.put('studio/vision/timeline.json', JSON.stringify(film));
    return assemble(f.root).waiting.filter((w) => w.thing === 'low-tide').map((w) => w.type);
  };
  expect([asks('planned'), asks('concept')]).toEqual([[], ['concept']]);
});

describe('two cards of one shot at the desk', () => {
  const card = (key: string, type: 'film' | 'picture', note: string) => ({ key, type, note, title: 'The sandbank', thing: 'dune' }) as Card;
  const film = card('a', 'film', 'The wall falls.');
  const still = card('b', 'picture', 'Timber, before and after. Look left.');
  it('a film and a picture are told apart by their kind', () => {
    expect([film, still].map((c) => askedOf(c, [film, still]))).toEqual(['A film', 'A picture']);
  });
  it('two pictures by their first sentence, and by their number where that is the same', () => {
    const other = card('c', 'picture', 'The same wall at night.');
    expect([still, other].map((c) => askedOf(c, [still, other]))).toEqual(['Timber, before and after.', 'The same wall at night.']);
    const twin = card('d', 'picture', still.type === 'picture' ? still.note : '');
    expect([still, twin].map((c) => askedOf(c, [still, twin]))).toEqual(['A picture, 1 of 2', 'A picture, 2 of 2']);
  });
  it('one card of its name asks as before', () => expect(askedOf(film, [film])).toBe('How is it?'));
});

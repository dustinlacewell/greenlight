/** What lies on Judge's shelf, as cards: the options of a choice, what waits, and what was judged. Pure. */
import type { Grade } from '../../../../core/formats/verdicts.ts';
import type { Card } from '../../deck/cards.ts';
import type { Judged } from '../../deck/worn.ts';
import type { Index } from '../../film-index.ts';
import type { Lying } from '../../room/lying.ts';
import { mediaOf } from '../../things/file-facts.ts';
import { titleOf } from '../../ui/title.ts';
import { lineOf } from './queue.ts';
import { optionTitle } from './shown.ts';

type Options = Extract<Card, { type: 'choice' }>['options'];

/** `wears`: the mark of each, as it is pressed here. */
export const optionTiles = (options: Options, wears: (Grade | undefined)[]): Lying[] =>
  options.map((o, i) => ({ media: o.media, name: o.name || `Option ${o.n}`, title: optionTitle(o), badge: `${o.n}`, wears: wears[i] ?? null }));

export const waitingTiles = (cards: Card[]): Lying[] => cards.map((c) =>
  ({ id: c.key, media: c.type === 'choice' ? c.options[0]?.media : c.media, name: c.title, title: c.title, line: lineOf(c, cards), ...(c.type === 'idea' || c.type === 'question' ? { wears: null } : {}) }));

/** By the subject it tries, else by its shot or element: a scene holds too many for its name to tell them apart. */
function called({ file, thing }: Judged, index: Index): string {
  const made = index.versionedWithFile(file);
  const subject = made?.pieces?.find((p) => p.media.some((m) => m.path === file));
  return subject?.name ?? made?.name ?? (thing === 'film' ? titleOf(file, index) : index.nameOf(thing));
}

export const judgedTiles = (rows: Judged[], index: Index): Lying[] => rows.map((row) => {
  const { file, grade } = row;
  const name = called(row, index);
  return { media: mediaOf(file, index), name, title: name, wears: grade };
});

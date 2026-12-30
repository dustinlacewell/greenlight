/** One film, picture or sound to be judged: a card that waits, or a file they marked today and open again. */
import type { Media } from '../../../shared/types.ts';
import type { Card } from '../../deck/cards.ts';
import type { Index } from '../../film-index.ts';
import { kindOfPath } from '../../shot/kind.ts';
import { base } from '../../ui/format.ts';
import { titleOf } from '../../ui/title.ts';

export interface Subject {
  /** the card it answers */
  card: string;
  file: string;
  media: Media;
  thing: string;
  place: string;
  /** what the thing is called to them */
  name: string;
  scene?: string;
  /** what the verdict's page calls it */
  verdictTitle: string;
  /** what the director wrote when showing it */
  note: string;
}

export function subjectOfCard(card: Extract<Card, { type: 'film' | 'picture' | 'sound' }>): Subject {
  const { key, file, media, thing, place, title, scene, verdictTitle, note } = card;
  return { card: key, file, media, thing, place, name: title, scene, verdictTitle, note };
}

export function subjectOfFile(file: string, index: Index, shownNote = '', link?: string): Subject {
  const made = index.versionedWithFile(file);
  const scene = made ? index.sceneOf(made.id) : link ? index.scene(link) : index.scenes.find((c) => c.shelf.some((m) => m.path === file));
  const media = made?.media.find((m) => m.path === file) ?? scene?.shelf.find((m) => m.path === file)
    ?? { path: file, kind: kindOfPath(file), mtime: 0, size: 0 };
  const thing = made?.id ?? link ?? scene?.id ?? 'film';
  return {
    card: `again:${file}`, file, media, thing, place: scene?.domain ?? 'whole', name: thing === 'film' ? titleOf(file, index) : index.nameOf(thing),
    scene: scene?.name, verdictTitle: made ? `${made.name}: ${base(file)}` : base(file), note: media.shownNote ?? shownNote,
  };
}

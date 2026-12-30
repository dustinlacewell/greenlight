/** What an element is known by on a card, and the order of the elements among themselves. Its versions are told as a shot's are (shared/takes.ts). Pure. */
import type { Cut } from '../../shared/cut.ts';
import { currentOf, shotVersions } from '../../shared/takes.ts';
import type { Element, Media } from '../../shared/types.ts';

/** Its current version; where it has none yet, the best that lies there. */
export const faceOf = (element: Element, stands: Cut['stands']): Media | undefined => currentOf(element, stands) ?? element.best ?? element.media[0];

const newestOf = (media: Media[]) => media.reduce((last, m) => Math.max(last, m.shownAt ?? m.mtime), 0);

/** The one with the newest version first; those that have none follow, by their newest file. */
export function newestElements(elements: Element[], stands: Cut['stands']): Element[] {
  const of = new Map(elements.map((e) => [e, [newestOf(shotVersions(e, stands).map((v) => v.media)), newestOf(e.media)]]));
  return [...elements].sort((a, b) => of.get(b)![0] - of.get(a)![0] || of.get(b)![1] - of.get(a)![1]);
}

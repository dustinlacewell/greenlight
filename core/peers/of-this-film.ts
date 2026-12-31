/** By what one would know this film again, so that it does not leave the house. */
import { basename } from 'node:path';
import { begun } from '../formats/begun.ts';
import { notes } from '../formats/notes.ts';
import { allVerdicts } from '../pages.ts';
import { areaNames, at, departmentNames, page, type Production } from '../production.ts';
import { telling } from '../rules/offer.ts';
import { isFolder, namesIn } from '../store/files.ts';

export interface OfFilm {
  /** the film, its people, its areas, their pieces and the jobs */
  names: string[];
  /** The same without what is also ordinary speech, for pages nobody looks through one by one: `fire` counts only as `area/fire`, */
  sure: string[];
  /** and a name of two words only with its dash. */
  joined: string[];
  /** all that the patron said */
  said: string[];
}
export function ofThisFilm(p: Production): OfFilm {
  const pieces = (area: string): string[] => namesIn(at(p, p.paths.areas, area)).filter((piece) => isFolder(at(p, p.paths.areas, area, piece)));
  const places = areaNames(p).map((area) => ({ area, pieces: pieces(area) }));
  const whole = [p.settings.name, p.settings.name.replace(/^(?:the|an?) /i, ''), p.settings.patron, basename(p.root)];
  const own = [...places.flatMap(({ area, pieces }) => [area, ...pieces]), ...begun(page(p, p.pages.begun)).map((b) => b.job)];
  const pairs = places.flatMap(({ area, pieces }) => pieces.map((piece) => `${area}/${piece}`));
  const known = (names: string[]): string[] => telling(names, departmentNames(p));
  const wordsOf = (name: string): number => name.split(/[- ]/).length;
  return {
    names: known([...whole, ...own]),
    sure: known([...whole, ...own.filter((name) => wordsOf(name) > 2), ...pairs]),
    joined: known(own.filter((name) => wordsOf(name) === 2)),
    said: [...allVerdicts(p), ...notes(page(p, p.pages.notes))].map((one) => one.words),
  };
}

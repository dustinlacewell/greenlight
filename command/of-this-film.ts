/** By what one would know this film again, so that it does not leave the house. */
import { basename } from 'node:path';
import { begun } from '../core/formats/begun.ts';
import { notes } from '../core/formats/notes.ts';
import { areaNames, at, departmentNames, page, type Production } from '../core/production.ts';
import { telling } from '../core/rules/offer.ts';
import { isFolder, namesIn } from '../core/store/files.ts';
import { allVerdicts } from './waiting.ts';

/** The film, its people, its areas, their pieces and the jobs; and all that the patron said. */
export function ofThisFilm(p: Production): { names: string[]; said: string[] } {
  const places = areaNames(p).flatMap((area) => [area, ...namesIn(at(p, p.paths.areas, area)).filter((piece) => isFolder(at(p, p.paths.areas, area, piece)))]);
  const names = [p.settings.name, p.settings.patron, basename(p.root), ...places, ...begun(page(p, p.pages.begun)).map((b) => b.job)];
  return { names: telling(names, departmentNames(p)), said: [...allVerdicts(p), ...notes(page(p, p.pages.notes))].map((one) => one.words) };
}

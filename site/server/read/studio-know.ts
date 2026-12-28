/** What we know: the page across the fields, and every field that has a thesis, in the order of the film. */
import { DIR } from '../../shared/folders.ts';
import { plainName } from '../model/studio-words.ts';
import { list, read } from './studio-disk.ts';
import { timeline } from './studio-facts.ts';
import { front } from './studio-parse.ts';
import type { Theses } from './studio-shapes.ts';
import { placeInFilm, sevenOf, thesisOf } from './studio-thesis.ts';

export function theses(root: string): Theses {
  const film = timeline(root).sections;
  const fields = list(root, DIR.knowledge).folders.flatMap((field) => {
    const page = `${DIR.knowledge}/${field}/thesis.md`;
    const text = read(root, page);
    if (text === undefined) return [];
    return [{ field, name: plainName(field), page, ...thesisOf(front(text).body) }];
  });
  const whole = read(root, `${DIR.knowledge}/thesis.md`);
  return {
    whole: whole === undefined ? undefined : sevenOf(front(whole).body, fields.map((f) => f.field)),
    fields: fields.sort((a, b) => placeInFilm(a.field, film) - placeInFilm(b.field, film) || a.name.localeCompare(b.name)),
  };
}

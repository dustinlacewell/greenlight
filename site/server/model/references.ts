/** What the patron brought: one page each in the intake, in a folder for the piece, the area or the film, the picture beside it. */
import { pages } from '../../shared/folders.ts';
import type { Reference } from '../../shared/types.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { readReference } from '../read/reference.ts';
import type { Reader } from '../read/reader.ts';

export function references(r: Reader): Reference[] {
  return r.list(pages.references).flatMap((thing) => {
    const dir = `${pages.references}/${thing}`;
    const files = r.list(dir);
    return files.filter((f) => f.endsWith('.md')).flatMap((f) => {
      const page = `${dir}/${f}`;
      const whole = readReference(r.text(page));
      if (!whole) return [];
      const { about, ...read } = whole;
      const stem = f.slice(0, -3);
      const picture = files.find((x) => x.slice(0, x.lastIndexOf('.')) === stem && kindOf(x) === 'image');
      return [{ page, thing: about ?? thing, ...read, picture: picture && `${dir}/${picture}`, mtime: r.mtime(`${dir}/${picture ?? f}`) }];
    });
  }).sort((a, b) => b.ts - a.ts || b.mtime - a.mtime);
}

import { resolve } from 'node:path';
import type { HeartRow } from '../../core/formats/hearts.ts';
import { somewhere, type Production } from '../../core/production.ts';
import { isFile, markOf } from '../../core/store/files.ts';
import { maybe } from '../args.ts';
import { command } from '../command.ts';
import { heartsOn, notesOn, shownOn, verdictsOn } from '../said.ts';
import { hearts } from '../waiting.ts';

const about = `    greenlight heard AREA/PIECE     or AREA, or a folder below a piece
    greenlight heard film           what they said of the whole
    greenlight heard                every heart, and whether the loved file is still the one they loved`;

export default command({
  about,
  takes: { place: maybe() },
  run({ production: p, say }, { place }) {
    const told = (given: HeartRow[]): string[] => given.map((h) => heartLine(p, h));
    if (!place) return say(told(hearts(p).reverse()).join('\n'));
    const where = place === 'film' ? place : somewhere(p, place);
    const parts: [string, string[]][] = [
      ['THEY SAID', verdictsOn(p, where)], ['THEY WROTE', notesOn(p, where)],
      ['HEARTS', told(heartsOn(p, where))], ['SHOWN, AND NO WORD YET', shownOn(p, where)],
    ];
    const some = parts.filter(([, lines]) => lines.length);
    for (const [title, lines] of some) say(`\n${title}\n${lines.join('\n')}`);
    if (!some.length) say(`Nothing of ${where} was shown yet, and they said nothing of it.`);
  },
});

/** One heart, and where the loved thing is now. */
function heartLine(p: Production, { at, file, hash, copy }: HeartRow): string {
  const full = resolve(p.root, file);
  const there = isFile(full);
  const lost = `${there ? 'CHANGED since' : 'GONE'}${copy ? `, as they saw it: ${copy}` : ', and no copy was kept'}`;
  return `- ${at}  ${file}  ${there && markOf(full) === hash ? 'unchanged' : lost}`;
}

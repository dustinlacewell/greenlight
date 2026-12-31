import { at, rel, type Production } from '../../core/production.ts';
import { reaches, thingOf, type Entry } from '../../core/rules/changelog.ts';
import { isFile, isFolder } from '../../core/store/files.ts';
import { Refused } from '../../core/refused.ts';
import { maybe } from '../args.ts';
import { entries, usersOf, usesOf } from '../changelog.ts';
import { command } from '../command.ts';

const about = `    greenlight changelog                    what every job made better, newest first
    greenlight changelog THING              one part of the stock, a master or a page: what happened to it, and what uses it
    greenlight changelog AREA/PIECE         what got better in the things this piece uses or cites

It is read from what was handed in; nobody writes it. \`greenlight begin\` hands a maker what is new for its place.`;

export default command({
  about,
  takes: { of: maybe('a part of the stock, a master, a page, or AREA/PIECE') },
  run({ production: p, folder, say }, { of }) {
    const all = entries(p);
    if (!of) return say(all.map(told).join('\n') || 'Nothing was handed in yet.');
    const place = placeOf(p, of, folder);
    const own = all.filter((e) => e.things.includes(place));
    const uses = usesOf(p, place);
    const news = all.filter((e) => !own.includes(e) && reaches(e, uses));
    const users = usersOf(p, [place]);
    say([
      `${place}`,
      ...part('What happened to it', own.map(told)),
      ...part('What got better in the things it uses', news.map((e) => told({ ...e, things: e.things.filter((thing) => uses.has(thing)) }))),
      ...part('Used by', users.map((user) => `- ${user}`)),
    ].join('\n'));
  },
});

const part = (title: string, lines: string[]): string[] => [`\n${title}:`, ...(lines.length ? lines : ['nothing'])];
const told = (e: Entry): string => `- ${e.at.slice(0, 16)}  ${e.learned || `${e.job} said nothing of what it learned.`}  (${e.job})${e.things.map((thing) => `\n  better: ${thing}${e.won[thing] ? `: ${e.won[thing]}` : ''}`).join('')}`;

/** A piece goes by its short name, as everywhere. */
function placeOf(p: Production, typed: string, folder: string): string {
  const piece = `${p.paths.areas}/${typed}`;
  if (isFolder(at(p, piece))) return piece;
  const name = thingOf(rel(p, typed, folder), p.paths);
  if (!isFile(at(p, name)) && !isFolder(at(p, name))) throw new Refused(`${typed}: there is no such thing here.`);
  return name;
}

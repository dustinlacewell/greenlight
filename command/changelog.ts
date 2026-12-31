/** Who uses what, read from the programs and pages themselves, so that news finds its way (docs/formats/changelog.md). */
import { basename, extname } from 'node:path';
import { begun } from '../core/formats/begun.ts';
import { at, page, type Production } from '../core/production.ts';
import { changelog, reaches, thingOf, thingsNamed, type Entry } from '../core/rules/changelog.ts';
import { filesBelow, isFile, read, sizeOf } from '../core/store/files.ts';
import { handIns } from './hand-ins.ts';
import { LARGEST, PROGRAM } from './programs-of-ours.ts';

export const entries = (p: Production): Entry[] => changelog(handIns({ production: p }), p.paths);

/** What was only said in a room is no use of a thing. */
const TALK = ['room', '__pycache__'];
const counts = (file: string): boolean => PROGRAM.has(extname(file)) || extname(file) === '.md';

/** What stands in the programs and pages of one folder, or in one page. Never itself. */
export function usesOf(p: Production, place: string): Set<string> {
  const files = isFile(at(p, place)) ? [place] : filesBelow(at(p, place), (folder) => !TALK.includes(basename(folder))).map((file) => `${place}/${file}`);
  const texts = files.filter((file) => counts(file) && sizeOf(at(p, file)) < LARGEST).map((file) => read(at(p, file)));
  const uses = new Set(texts.flatMap((text) => thingsNamed(text, p.paths)));
  uses.delete(thingOf(place, p.paths));
  return uses;
}

/** Everything that may use another thing: a piece, a part of the stock, a master. */
function users(p: Production): string[] {
  const { areas, stock, masters } = p.paths;
  const second = (home: string): string[] => [...new Set(filesBelow(at(p, home), (folder) => !TALK.includes(basename(folder)))
    .map((file) => file.split('/')).filter((parts) => parts.length > 2).map((parts) => `${home}/${parts[0]}/${parts[1]}`))];
  return [...second(areas), ...second(stock), ...filesBelow(at(p, masters)).filter((file) => file.endsWith('.md')).map((file) => `${masters}/${file}`)];
}

/** Everything that uses one of these things. */
export function usersOf(p: Production, things: readonly string[]): string[] {
  const own = new Set(things);
  return users(p).filter((user) => !own.has(user)).filter((user) => { const uses = usesOf(p, user); return things.some((thing) => uses.has(thing)); });
}

/** What got better in the things a place uses since somebody last began there; nothing where nobody worked there before. The newest line of `begun` is the job that asks. */
export function newsSince(p: Production, where: string, job: string): Entry[] {
  const before = begun(page(p, p.pages.begun)).filter((b) => b.place === where).slice(0, -1).at(-1);
  if (!before) return [];
  const uses = usesOf(p, `${p.paths.areas}/${where}`);
  return entries(p).filter((e) => e.at > before.at && e.job !== job && e.job !== before.job && reaches(e, uses));
}

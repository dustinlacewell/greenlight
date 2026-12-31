/** A kit as it lies on the disk, which of its files go along and where, and what happens to each in a production. */
import { lstatSync, readdirSync, realpathSync, type Stats } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { printable, readKit, unfit, type Kit } from '../core/formats/kits.ts';
import { tidy } from '../core/formats/paths.ts';
import { byName } from '../core/formats/text.ts';
import { at, craftPages, departmentNames, real, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { staysBehind, step, type Step as Does } from '../core/rules/kits.ts';
import { isFile, isFolder, markOfWords, read } from '../core/store/files.ts';

export const PAGE = 'kit.json';

/** `typed`: the folder as it was named; `from`: where the caller stands. */
export function openKit(typed: string, from: string): { kit: Kit; files: [place: string, source: string][] } {
  const folder = resolve(from, typed);
  if (!isFolder(folder)) throw new Refused(`${tidy(typed)}: no such folder. A kit is a folder; unpack it first if it came as one file.`);
  const text = read(join(folder, PAGE));
  if (!text) throw new Refused(`${tidy(typed)} has no ${PAGE}, so it is no kit. What stands in one: docs/formats/kits.md`);
  const kit = kitOf(text);
  return { kit, files: filesOf(realpathSync.native(folder), kit) };
}

/** What the form says goes on after the name of the page. */
function kitOf(text: string): Kit {
  try { return readKit(text); } catch (e) { throw e instanceof Refused ? new Refused(`${PAGE} ${e.message}`) : e; }
}

/** A place is `stock/PATH` or `departments/NAME/handbook/PAGE.md`, wherever the production keeps those two. */
function filesOf(top: string, kit: Kit): [string, string][] {
  const found = new Map<string, [string, string]>();
  const put = (place: string, source: string): void => {
    // small and large letters are the same place on some systems
    const held = found.get(place.toLowerCase());
    if (held && (held[0] !== place || asHere(held[1]) !== asHere(source))) throw new Refused(`${PAGE} sends two files to ${place}.`);
    found.set(place.toLowerCase(), held ?? [place, source]);
  };
  for (const named of kit.stock) for (const path of below(top, named, kit.leave)) put(`stock/${path}`, join(top, path));
  for (const { department, page } of kit.departments) {
    for (const path of below(top, page, kit.leave)) put(`departments/${department}/handbook/${path.split('/').at(-1)}`, join(top, path));
  }
  return [...found.values()].sort(([a], [b]) => byName(a, b));
}

const asHere = (path: string): string => (sep === '\\' ? path.toLowerCase() : path);
const lies = (path: string): Stats | undefined => {
  try { return lstatSync(path); } catch { return undefined; }
};
export const isLink = (path: string): boolean => {
  try { return asHere(realpathSync.native(path)) !== asHere(path); } catch { return true; }
};

/** The files at this path of the kit, as paths from its top. */
function below(top: string, path: string, leave: readonly string[]): string[] {
  if (staysBehind(path, leave)) return [];
  const full = join(top, path);
  if (!lies(full)) throw new Refused(`${PAGE} names ${path}, and it is not in the kit.`);
  const fault = unfit(path);
  if (fault) throw new Refused(`The kit holds \`${printable(path)}\`, and that ${fault}.`);
  if (isLink(full)) throw new Refused(`${path} is a link. A kit holds its files itself: put a true copy there.`);
  if (isFolder(full)) return readdirSync(full).sort(byName).flatMap((name) => below(top, `${path}/${name}`, leave));
  return isFile(full) ? [path] : [];
}

/** `left`: something of the production lies there and is not written over; `why` says more. */
export interface Step { does: Does | 'left'; place: string; source: string; target: string; mark: string; why: string }

const homeOf = (p: Production, place: string): string => at(p, place.startsWith('stock/') ? p.paths.stock : p.paths.departments);
export const targetOf = (p: Production, place: string): string => join(homeOf(p, place), place.slice(place.indexOf('/') + 1));

/** `laid`: the mark of the file this kit once laid there. `brings`: the departments that come with it. */
export function stepFor(p: Production, place: string, source: string, laid: string | undefined, brings: ReadonlySet<string>): Step {
  const [target, mark] = [targetOf(p, place), markOfWords(source)];
  let does: Step['does'] = step(mark, lyingThere(target, homeOf(p, place)), laid);
  let why = does === 'left' ? (laid ? 'you have changed it' : 'something of yours has this name') : '';
  if (does === 'new') {
    why = noHome(p, place, brings);
    if (why) does = 'left';
  }
  return { does, place, source, target, mark, why };
}

/** The mark of the file that lies there; nothing: the place is free; '': something that is no file of its own. */
export function lyingThere(target: string, home: string): string | undefined {
  if (!asHere(real(target)).startsWith(asHere(join(real(home), sep)))) throw new Refused(`${target} leads out of ${home} through a link.`);
  for (let folder = dirname(target); folder.length > home.length; folder = dirname(folder)) {
    if (lies(folder) && !isFolder(folder)) return '';
  }
  const there = lies(target);
  if (!there) return undefined;
  return there.isFile() ? markOfWords(target) : '';
}

/** Why a free place is no place for this file. */
function noHome(p: Production, place: string, brings: ReadonlySet<string>): string {
  if (place.startsWith('stock/')) return '';
  const [, department, kind, ...rest] = place.split('/');
  const isKnown = departmentNames(p).includes(department);
  if (kind === 'department.md') return isKnown ? 'there is a department of this name, and its own card would be hidden' : '';
  if (!isKnown && !brings.has(department)) {
    return `there is no department ${department} here. Lay it down, then call this again: greenlight new department ${department} "its question"`;
  }
  return (kind === 'handbook' || kind === 'checks') && craftPages(p, department, kind).has(rest.join('/')) ? 'the shared craft has a page of this name, and nobody would be handed that one any more' : '';
}

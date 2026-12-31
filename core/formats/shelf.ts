/** A shelf: what a production lets its peers read, as a list (docs/formats/peers.md). What a peer sends is foreign, and `readShelf` is the only door for it. Pure. */
import { Refused } from '../refused.ts';
import { isGroup } from './json.ts';
import { isName, LISTS, oneLine, printable, unfit } from './kits.ts';
import { first } from './text.ts';

/** `path` begins with `stock/` or `departments/`, wherever the production keeps those two. `mark`: that of kits. */
export interface OnShelf { path: string; size: number; mark: string }
/** An entry of the changelog without its job. */
export interface Better { at: string; learned: string; things: string[]; won: Record<string, string> }
export interface Shelf { files: OnShelf[]; changelog: Better[] }

/** More than any honest shelf has. `file`, `take`: bytes of one file, and of all that is taken at once. */
export const MOST = { files: 20_000, entries: 20_000, things: 500, file: 200_000_000, take: 2_000_000_000 };
/** signs of a sentence that are told */
const SENTENCE = 600;

const LAYERS = ['handbook', 'techniques', 'checks'];
const EXAM = /^exam(-answers|-results)?(\.md)?$/i;
/** May this lie on a shelf at all? Never what a department has open, its journal and its exam, nor the lists of what was laid down here. */
export function mayLie(path: string): boolean {
  const [home, name = '', layer, ...rest] = path.split('/');
  if (home === 'stock') return !!name && name.toLowerCase() !== LISTS;
  if (home !== 'departments' || !isName(name) || rest.some((part) => EXAM.test(part))) return false;
  return layer === 'department.md' ? !rest.length : LAYERS.includes(layer) && rest.length > 0;
}

/** The shelf as it may be used, every word of it fit to be shown. One fault, and nothing of it is believed. */
export function readShelf(given: unknown): Shelf {
  if (!isGroup(given)) throw new Refused('its shelf is no list of files');
  const files = listed(given.files, 'files', MOST.files).map(fileOf);
  mustFitTogether(files.map((file) => file.path));
  return { files, changelog: listed(given.changelog, 'changelog', MOST.entries).map(betterOf) };
}

function listed(given: unknown, name: string, most: number): unknown[] {
  if (!Array.isArray(given)) throw new Refused(`its shelf has no list \`${name}\``);
  if (given.length > most) throw new Refused(`its shelf names more than ${most} under \`${name}\``);
  return given;
}

function fileOf(given: unknown): OnShelf {
  const { path, size, mark } = isGroup(given) ? given : {};
  if (typeof path !== 'string') throw new Refused('its shelf names a file without a path');
  mustFit(path);
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 0) throw new Refused(`its shelf does not say how large ${path} is`);
  if (size > MOST.file) throw new Refused(`${path} on its shelf is larger than ${MOST.file / 1e6} MB`);
  if (typeof mark !== 'string' || !/^[0-9a-f]{12}$/.test(mark)) throw new Refused(`${path} on its shelf has no proper mark`);
  return { path, size, mark };
}

function mustFit(path: string): void {
  const fault = unfit(path);
  if (fault) throw new Refused(`its shelf names \`${first(printable(path), 200)}\`, and that ${fault.replace('the kit', 'the shelf')}`);
  if (!mayLie(path)) throw new Refused(`its shelf names \`${first(path, 200)}\`, and that is no place of a thing one shares`);
}

/** No place twice, and none that is a file and a folder. Small and large letters are the same place on some systems. */
function mustFitTogether(paths: readonly string[]): void {
  const places = new Set(paths.map((path) => path.toLowerCase()));
  if (places.size < paths.length) throw new Refused('its shelf names one file twice');
  for (const path of places) for (let end = path.lastIndexOf('/'); end > 0; end = path.lastIndexOf('/', end - 1)) {
    if (places.has(path.slice(0, end))) throw new Refused(`its shelf has ${path.slice(0, end)} as a file and as a folder`);
  }
}

function betterOf(given: unknown): Better {
  const { at, learned, things, won } = isGroup(given) ? given : {};
  if (typeof at !== 'string' || !/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(at)) throw new Refused('its changelog has an entry without a time');
  const named = listed(things, 'things', MOST.things).map((thing) => {
    if (typeof thing !== 'string') throw new Refused('its changelog names a thing that is no path');
    mustFit(thing);
    return thing;
  });
  const said = isGroup(won) ? won : {};
  return { at, learned: sentence(learned), things: named, won: Object.fromEntries(named.flatMap((thing) => (Object.hasOwn(said, thing) ? [[thing, sentence(said[thing])]] : []))) };
}
const sentence = (given: unknown): string => (typeof given === 'string' ? first(oneLine(given), SENTENCE) : '');

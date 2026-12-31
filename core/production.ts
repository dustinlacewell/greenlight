/**
 * One production: its folder, its settings, and what lies where. `openProduction` gives it as a value that is handed to
 * whoever needs it. Nobody else builds a path from the settings.
 */
import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { type Folders, isVerdictPage, pagesOf, type Pages } from './formats/folders.ts';
import { what as whatOf } from './formats/pages.ts';
import { slashed, tidy } from './formats/paths.ts';
import { readSettings, withDefaults, type Settings, type Whole } from './formats/settings.ts';
import { byName, byPath } from './formats/text.ts';
import { when } from './formats/times.ts';
import { Refused } from './refused.ts';
import { isPlace, mayBePiece } from './rules/film.ts';
import { filesBelow, isFile, isFolder, matching, namesIn, read } from './store/files.ts';

export const SETTINGS = 'greenlight.json';
export type Env = Record<string, string | undefined>;

/** `paths`, `pages`: from the top, with slashes. `craft`: the folder of the shared departments. `written`: the settings without their defaults. */
export interface Production { root: string; config: string; craft: string; settings: Whole; written: Settings; paths: Folders; pages: Pages }
export interface Places { /** a settings file that lies elsewhere */ config?: string; /** the shared departments */ craft?: string }

export function openProduction(root: string, { config, craft = craftFolder() }: Places = {}): Production {
  const top = real(root);
  const file = settingsFile(top, config);
  const text = read(file);
  if (!text) throw new Refused(`${file} is missing or empty.`);
  const given = readSettings(text);
  if ('refused' in given) throw new Refused(given.refused);
  const settings = withDefaults(given.settings);
  return { root: top, config: file, craft, settings, written: given.settings, paths: settings.paths, pages: pagesOf(settings.paths) };
}
/** The settings file of the production at `top`; `config`: one that lies elsewhere. */
export const settingsFile = (top: string, config?: string): string => (config ? real(config) : join(top, SETTINGS));

export function findProduction(env: Env = process.env, from: string = process.cwd()): Production {
  const { root, ...places } = whereProduction(env, from);
  return openProduction(root, places);
}
/**
 * Where the production `from` lies in, and its settings file, neither of them read. GREENLIGHT_PRODUCTION names another;
 * GREENLIGHT_CONFIG a settings file elsewhere.
 */
export function whereProduction(env: Env = process.env, from: string = process.cwd()): Required<Places> & { root: string } {
  const { GREENLIGHT_CONFIG: config, GREENLIGHT_PRODUCTION: named } = env;
  const around = above(real(from));
  const craft = craftFolder(env);
  if (named || config) {
    const top = real(named || dirname(real(config!)));
    if (around && !sameFolder(around, top)) {
      throw new Refused(`You stand in the production ${around}, but the environment names ${top}. Nothing was done. `
        + 'Take GREENLIGHT_PRODUCTION and GREENLIGHT_CONFIG out of the environment to work here, or go there first.');
    }
    return { root: top, config: settingsFile(top, config), craft };
  }
  if (around) return { root: around, config: settingsFile(around), craft };
  throw new Refused(`No ${SETTINGS} here or above. Begin a production: greenlight init FOLDER`);
}
/** The production a folder lies in, if any. */
export function above(folder: string): string | undefined {
  for (let at = folder; ; at = dirname(at)) {
    if (isFile(join(at, SETTINGS))) return at;
    if (dirname(at) === at) return undefined;
  }
}

/** The shared departments lie beside the source. */
export const craftFolder = (env: Env = process.env): string => env['GREENLIGHT_CRAFT'] || join(real(import.meta.dirname), '..', 'craft');

// ---- paths

/** The path as this system knows it, also of a file that is not there yet. */
export function real(path: string): string {
  const full = resolve(path);
  try { return realpathSync.native(full); } catch { return dirname(full) === full ? full : join(real(dirname(full)), basename(full)); }
}
const flatCase = (path: string): string => (sep === '\\' ? path.toLowerCase() : path);
const sameFolder = (a: string, b: string): boolean => flatCase(a) === flatCase(b);
/** The path from a folder on, with slashes; nothing where it lies elsewhere. The folder itself is `.`. */
function inside(folder: string, path: string): string | undefined {
  if (sameFolder(folder, path)) return '.';
  const top = folder.endsWith(sep) ? folder : folder + sep;
  return flatCase(path).startsWith(flatCase(top)) ? path.slice(top.length).replaceAll(sep, '/') : undefined;
}

/** A path from the production's top, as this system writes it. */
export const at = ({ root }: Production, ...path: string[]): string => join(root, ...path);
/** One of the production's pages, or an empty text. */
export const page = (p: Production, path: string): string => read(at(p, path));

/** How pages write the path that somebody typed: from the production's top, with slashes. `from`: where they stand. */
export function rel(p: Production, path: string, from: string = process.cwd()): string {
  const tries = [...new Set([resolve(p.root, path), resolve(from, path)])].map(real);
  const found = tries.flatMap((full) => inside(p.root, full) ?? []);
  if (!found.length) throw new Refused(`${tidy(path)} lies outside ${p.root}.`);
  return found.find((name) => existsSync(at(p, name))) ?? found[0];
}
/** The same, of a file that must be there. */
export function fileNamed(p: Production, path: string, from?: string): string {
  const name = rel(p, path, from);
  if (!isFile(at(p, name))) throw new Refused(`${path}: no such file.`);
  return name;
}
/** How to name one of our own or of the shared pages, given whole, to somebody who wants to open it. */
export const shown = (p: Production, full: string): string => inside(p.root, tidy(full)) ?? slashed(full);

/** A file as a maker names it: from the top, from the departments, or from the folder above departments, stock or masters. A thing in stock may be named by its folder. */
export function pageNamed(p: Production, name: string): string | undefined {
  const { departments, stock, masters } = p.paths;
  const starts = [p.root, at(p, departments), dirname(at(p, departments)), dirname(at(p, stock)), dirname(at(p, masters))];
  return starts.flatMap((start) => [resolve(start, name), resolve(start, name, 'card.md')]).map(real).find((full) => isFile(full) && inside(p.root, full));
}
/** Does it lie where a thing that was won stands ready for others? */
export const keeps = (p: Production, full: string): boolean => [p.paths.stock, p.paths.masters].some((home) => inside(at(p, home), full));
/** Is this a page, a check or a tool that the next maker is handed? A journal, an exam and the open work are not. */
export function handsOn(p: Production, full: string): boolean {
  const parts = inside(at(p, p.paths.departments), full)?.split('/');
  if (parts) return !parts.includes('open') && parts.at(-1) !== 'journal.md' && !parts.slice(1).some((part) => part.startsWith('exam'));
  return keeps(p, full) || !!inside(at(p, p.pages.inThisFilm), full);
}

// ---- areas and pieces

const places = (folder: string): string[] => namesIn(folder).filter((name) => isPlace(name) && isFolder(join(folder, name))).sort(byName);
export const areaNames = (p: Production): string[] => places(at(p, p.paths.areas));
/** The folders of an area that may be pieces (core/rules/film.ts). */
export const pieceNames = (p: Production, area: string): string[] =>
  places(at(p, p.paths.areas, area)).filter((name) => mayBePiece(name, p.settings.not_pieces));

/** AREA, AREA/PIECE, a folder below a piece, or `-`; checked. */
export function placeNamed(p: Production, typed: string): string {
  const name = typed.replaceAll('\\', '/').replace(/^\/+|\/+$/g, '');
  if (name === '-') return name;
  if (name === '' || name === '.' || name.includes('..') || !isFolder(at(p, p.paths.areas, name))) {
    throw new Refused(`There is no area or piece \`${name}\`. Lay it down first: greenlight new piece AREA/PIECE "what happens"`);
  }
  return name;
}
/** A place that has a folder, so that people can talk about it. */
export function somewhere(p: Production, typed: string): string {
  const name = placeNamed(p, typed);
  if (name === '-') throw new Refused('`-` has no room. Name an AREA or AREA/PIECE.');
  return name;
}

/** The pages of an area or a piece. */
export const wayOf = (p: Pick<Production, 'paths'>, area: string): string => `${p.paths.areas}/${area}/the-way-through.md`;
export const wonOf = (p: Production, area: string): string => `${p.paths.areas}/${area}/won.md`;
export const ideaOf = (p: Pick<Production, 'paths'>, piece: string): string => `${p.paths.areas}/${piece}/idea.md`;
export const talkOf = (p: Production, place: string): string => `${p.paths.areas}/${place}/room/talk.md`;
export const feedOf = (p: Pick<Production, 'paths'>, place: string): string => `${p.paths.areas}/${place}/room/feed.jsonl`;
/** What a place was called together for, and who is there. */
export const deliverableOf = (p: Pick<Production, 'paths'>, place: string): string => `${p.paths.areas}/${place}/room/deliverable.jsonl`;
/** How far one maker has read there. */
export const heardOf = (p: Production, place: string, who: string): string => `${p.paths.areas}/${place}/room/.heard-${who}`;
export const toldOf = (p: Pick<Production, 'pages'>, who: string): string => `${p.pages.own}/feed/${who}.json`;
/** What the director's program wrote down of a maker's news. */
export const newsOf = (p: Pick<Production, 'pages'>, who: string): string => `${p.pages.own}/news/${who}.json`;
export const verdictsOf = (p: Pick<Production, 'paths'>, area: string): string => `${p.paths.verdicts}/${area}.md`;
/** A page of the record: a talk as it was filed. */
export const recordOf = (p: Pick<Production, 'paths'>, page: string): string => `${p.paths.record}/${page}`;
export const lookBackOf = (p: Production, job: string): string => `${p.pages.lookbacks}/${job}.md`;
export const departmentOf = (p: Pick<Production, 'paths'>, department: string): string => `${p.paths.departments}/${department}/department.md`;
/** The page of a thing in stock, `KIND/NAME`. */
export const stockCardOf = (p: Pick<Production, 'paths'>, thing: string): string => `${p.paths.stock}/${thing}/card.md`;
export const journalOf = (p: Pick<Production, 'paths'>, department: string): string => `${p.paths.departments}/${department}/journal.md`;

/** Every feed there is, down to a folder below a folder of a piece. */
export const feeds = (p: Pick<Production, 'root' | 'paths'>): { place: string; page: string }[] => roomPages(p, 'feed.jsonl');
/** Every place a crew was called to, or that was made for one. */
export const deliverables = (p: Pick<Production, 'root' | 'paths'>): { place: string; page: string }[] => roomPages(p, 'deliverable.jsonl');
function roomPages(p: Pick<Production, 'root' | 'paths'>, page: string): { place: string; page: string }[] {
  // Places down to four of them, and below each its room.
  const enter = (path: string): boolean => {
    const parts = path.split('/'), name = parts.at(-1)!;
    if (parts.at(-2) === 'room') return false;
    return name === 'room' ? parts.length > 1 : isPlace(name) && parts.length <= 4;
  };
  return filesBelow(join(p.root, p.paths.areas), enter).filter((file) => file.endsWith(`/room/${page}`))
    .map((file) => file.slice(0, -`/room/${page}`.length)).map((place) => ({ place, page: `${p.paths.areas}/${place}/room/${page}` }));
}
/** Every page of verdicts, by the name of its area. */
export const verdictPages = (p: Production): { name: string; page: string }[] =>
  matching(at(p, p.paths.verdicts), '*.md').filter(isVerdictPage).map((file) => ({ name: file.slice(0, -3), page: `${p.paths.verdicts}/${file}` }));
/** What the patron laid into the intake. */
export const brought = (p: Production): string[] => filesBelow(at(p, p.paths.intake))
  .filter((file) => !/(^|\/)\.[^/]*$/.test(file) && !/[^/]\.(half|lock)$/.test(file)).map((file) => `${p.paths.intake}/${file}`);

// ---- departments: the shared craft first, then what this production added

const layers = (p: Production, department: string): string[] => [join(p.craft, department), at(p, p.paths.departments, department)];
export const departmentNames = (p: Production): string[] =>
  [...new Set([p.craft, at(p, p.paths.departments)].flatMap((top) => matching(top, '*/department.md').map((file) => file.split('/')[0])))].sort(byName);
/** Who is called where nobody is named: the departments this production has a card for; one without any works with the shared ones. */
export function crewNames(p: Production): string[] {
  const own = matching(at(p, p.paths.departments), '*/department.md').map((file) => file.split('/')[0]).sort(byName);
  return own.length ? own : departmentNames(p);
}
/** The pages of `handbook` or `checks`, whole paths by their names; the production's own page replaces a shared one of that name. */
export const craftPages = (p: Production, department: string, kind: 'handbook' | 'checks'): Map<string, string> =>
  new Map(layers(p, department).flatMap((layer) => matching(join(layer, kind), '*.md').map((file) => [file, join(layer, kind, file)] as const)));
/** The production's own card of a department goes before the shared one. */
export const departmentCard = (p: Production, department: string): string | undefined =>
  layers(p, department).reverse().map((layer) => join(layer, 'department.md')).find(isFile);
/** The page with the director's questions. */
export const checklists = (p: Production): string | undefined => craftPages(p, 'production', 'checks').get('director.md');

// ---- what a page says of itself, and since when we count

export const what = (p: Production, path: string): string => whatOf(page(p, path));
/** Is it from the time this production keeps with greenlight? */
export function counts(p: Production, stamp: string, now: Date): boolean {
  const [since, then] = [when(p.settings.since, now), when(stamp, now)];
  return !since || (!!then && then >= since);
}

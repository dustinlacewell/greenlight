/**
 * Where the pages of a production lie, from its top. The settings file may move each folder (docs/greenlight-json.md).
 * One process serves one production: `useFolders` is called once, before anything is read. Everything that needs a
 * path takes it from here at the moment it needs it, never from a constant of its own.
 */
import { FOLDERS, ID, pagesOf, type Folders, type Pages } from '../../core/formats/folders.ts';

export const DIR: Folders = { ...FOLDERS };

/** `given`: checked already (settings.ts). */
export function useFolders(given: Partial<Folders> = {}): void {
  Object.assign(DIR, FOLDERS, given);
  named = pagesOf(DIR);
}

/**
 * Folders from before the areas (`site.older` in the settings), laid out like them: `AREA/PIECE/…`. Nothing new is put
 * there, but what lies in them is still judged, loved and spoken of, and it belongs to its area.
 */
let older: readonly string[] = [];
export const olderFolders = (): readonly string[] => older;
export function useOlder(given: readonly string[] = []): void {
  older = given;
}

/** Where that lies which belongs to no area. */
const shared = () => DIR.shared_output || DIR.output;
/** The pages the site and the command share, by the folders as they are at this moment. */
let named = pagesOf(DIR);
export const pages: Pages = new Proxy({} as Pages, { get: (_, name) => named[name as keyof Pages] });

/** The pages that only the site knows; those the command knows too are named in core/. */
export const talkFile = (): string => `${DIR.record}/director.jsonl`;
export const thesisPage = (field?: string): string => `${DIR.knowledge}/${field === undefined ? '' : `${field}/`}thesis.md`;
/** The picture that shows what a thing in stock, `KIND/NAME`, can do. */
export const proofOf = (thing: string): string => `${DIR.stock}/${thing}/proof.png`;
/** The talk that was written by hand into a folder of work. */
export const folderTalk = (folder: string): string => `${folder}/talk.md`;

export const isIn = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

/**
 * The short name of a place, the same wherever a production keeps its folders: `areas/harbour/first-boat` for the
 * page's folder and for the folder of its pictures, `departments/light`, `stock/fog/bank`. What lies elsewhere keeps its path.
 */
const PLACES = ['areas', 'departments', 'stock', 'knowledge', 'record'] as const;
export function short(path: string): string {
  const p = path.replace(/\/+$/, '');
  if (DIR.shared_output && isIn(p, DIR.shared_output)) {
    const rest = p.slice(DIR.shared_output.length + 1);
    if (isIn(rest, 'departments') || isIn(rest, 'stock')) return rest;
  }
  if (p !== DIR.output && isIn(p, DIR.output)) {
    const rest = p.slice(DIR.output.length + 1);
    return isIn(rest, 'departments') || isIn(rest, 'stock') ? rest : `areas/${rest}`;
  }
  for (const key of PLACES) if (isIn(p, DIR[key])) return `${key}${p.slice(DIR[key].length)}`;
  return p;
}

/** The path of the page or folder that a short name stands for. */
export function long(name: string): string {
  for (const key of PLACES) if (isIn(name, key)) return `${DIR[key]}${name.slice(key.length)}`;
  return name;
}

/** The work a talk or a page names, as the crew names it ("harbour/first-boat", "light", "stock/fog"): its short name. */
export function workName(said: string, departments: string[]): string {
  const w = said.replace(/\\/g, '/').replace(/^\.\/|\/+$/g, '');
  const known = short(w);
  if (known !== w || PLACES.some((key) => isIn(w, key))) return known;
  for (const key of PLACES) {
    const own = DIR[key].slice(DIR[key].lastIndexOf('/') + 1);
    if (isIn(w, own)) return `${key}${w.slice(own.length)}`;
  }
  return departments.includes(w.split('/')[0]) ? `departments/${w}` : `areas/${w}`;
}

/** Where the pictures of a place lie. `name` is short. */
export const outputOf = (name: string): string =>
  isIn(name, 'areas') ? `${DIR.output}${name.slice('areas'.length)}` : `${shared()}/${name}`;

/** "harbour/first-boat/…" of a path in the areas or their output, or nothing. */
export function inAreas(path: string): string | undefined {
  const name = short(path);
  return name.startsWith('areas/') ? name.slice('areas/'.length) : undefined;
}

/** The same, also of what lies in an older folder. */
export function inAnyArea(path: string): string | undefined {
  const home = older.find((o) => path.startsWith(`${o}/`));
  return inAreas(path) ?? (home && path.slice(home.length + 1));
}

/** That, or the path as it is where it lies elsewhere. */
export const areaPart = (path: string): string => inAreas(path) ?? path;

export { ID };
/** The same in the name of a folder or a file. */
export const asFolder = (id: string): string => id.replaceAll('/', '-');

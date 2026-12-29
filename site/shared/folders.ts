/**
 * Where the pages of a production lie, from its top. The settings file may move each folder (docs/greenlight-json.md).
 * One process serves one production: `useFolders` is called once, before anything is read. Everything that needs a
 * path takes it from here at the moment it needs it, never from a constant of its own.
 */
export interface Folders {
  vision: string; departments: string; areas: string; knowledge: string; stock: string;
  record: string; verdicts: string; output: string; shared_output: string; intake: string; cache: string;
  /** `shared_output`: copies of hearts, pictures of departments and stock; empty: they lie in `output` */
  /** what the crew works on, written by a program of its own; most productions have none, and the board tells it */
  efforts: string;
}

export const DEFAULTS: Folders = {
  vision: 'studio/vision', departments: 'studio/departments', areas: 'studio/areas', knowledge: 'studio/knowledge',
  stock: 'studio/stock', record: 'studio/record', verdicts: 'studio/verdicts', output: 'studio/output', shared_output: '',
  intake: 'intake', cache: 'cache', efforts: 'studio/efforts',
};

export const DIR: Folders = { ...DEFAULTS };

/** Only a path inside the production is taken; anything else leaves the default. */
const inside = (v: unknown): v is string =>
  typeof v === 'string' && !!v && !/^([/\\]|[a-z]:)/i.test(v) && !v.split(/[/\\]/).includes('..');

/** The path as the site writes it, or nothing where it is no path inside the production. */
export const insidePath = (v: unknown): string | undefined => (inside(v) ? v.replace(/\\/g, '/').replace(/^\.\/|\/+$/g, '') : undefined);

export function useFolders(given: Partial<Record<keyof Folders, unknown>> = {}): void {
  for (const key of Object.keys(DEFAULTS) as (keyof Folders)[]) {
    DIR[key] = insidePath(given[key]) ?? DEFAULTS[key];
  }
}

/**
 * Folders from before the areas (`site.older` in the settings), laid out like them: `AREA/PIECE/…`. Nothing new is put
 * there, but what lies in them is still judged, loved and spoken of, and it belongs to its area.
 */
let older: readonly string[] = [];
export const olderFolders = (): readonly string[] => older;
export function useOlder(given: unknown = []): void {
  older = (Array.isArray(given) ? given : []).flatMap((v) => insidePath(v) || []);
}

/** Where that lies which belongs to no area. */
const shared = () => DIR.shared_output || DIR.output;
const open = () => `${DIR.departments}/production/open`;
/** The pages the site and the command share. */
export const pages = {
  get work() { return `${DIR.vision}/the-work.md`; },
  get timeline() { return `${DIR.vision}/timeline.json`; },
  get notes() { return `${DIR.vision}/notes.md`; },
  get questions() { return `${DIR.vision}/questions.md`; },
  get cut() { return `${DIR.vision}/cut.json`; },
  get hearts() { return `${DIR.vision}/hearts.json`; },
  get marks() { return `${DIR.vision}/marks`; },
  get heartCopies() { return `${shared()}/hearts`; },
  get verdicts() { return DIR.verdicts; },
  get references() { return DIR.intake; },
  get sent() { return `${DIR.verdicts}/sent.md`; },
  get gates() { return `${open()}/gates.md`; },
  get board() { return `${open()}/board.md`; },
  get begun() { return `${open()}/begun.md`; },
  get lookbacks() { return `${open()}/look-backs`; },
  get now() { return `${open()}/now.md`; },
  get pace() { return `${open()}/pace.md`; },
  get index() { return `${DIR.record}/index.json`; },
  get efforts() { return `${DIR.efforts}/efforts.json`; },
  get steps() { return `${DIR.efforts}/steps.jsonl`; },
  /** the line of the card, kept by `greenlight` */
  get line() { return `${DIR.cache}/greenlight/queue/card`; },
  /** what the jobs noted of their pictures and turns */
  get queue() { return `${DIR.cache}/gpu_queue`; },
  get jobs() { return `${DIR.cache}/now`; },
  /** the site's own small pictures: all of it may be deleted */
  get small() { return `${DIR.cache}/site`; },
};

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

/** A piece's id is its area and its own name: "harbour/first-boat". A shot that a timeline names may have one word. */
export const ID = /^[\w-]+(?:\/[\w-]+)?$/;
/** The same in the name of a folder or a file. */
export const asFolder = (id: string): string => id.replaceAll('/', '-');

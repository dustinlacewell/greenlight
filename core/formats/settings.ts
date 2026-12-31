/**
 * What greenlight.json may say (docs/greenlight-json.md), and the one sentence for what neither half can use.
 * Its twin is src/greenlight/core/settings.py; cases/settings.json holds them to each other. Pure.
 */
import { FOLDERS, insidePath, type Folders } from './folders.ts';
import { jsonText } from './json.ts';

/** Every setting, as it is once each that was not written has its default. */
export interface Whole {
  name: string;
  patron: string;
  /** so many answers of somebody who knows nothing count as a first sight */
  strangers: number;
  /** from this time on the production keeps with greenlight; empty: always */
  since: string;
  week: { starts: string; ends: string; from: number; aim: number };
  paths: Folders;
  /** folders of an area that are no pieces */
  not_pieces: string[];
  talks: string[];
  read_whole: string[];
  find: { also: string[]; not: string[] };
  also: { clock: Record<string, string>; show: string[] };
  sweep: { days: number };
  /** folders that peers may read, like `stock/sound` (docs/formats/peers.md) */
  share: string[];
  /** each production whose shelf we read: its folder, or `iroh:` and its public key */
  peers: Record<string, string>;
}
/** What is written there and was checked. A setting that is not written is not there. */
export type Settings = { [K in Exclude<keyof Whole, 'peers'>]?: Whole[K] extends unknown[] | string | number ? Whole[K] : Partial<Whole[K]> } & {
  peers?: Whole['peers'];
  site?: { port?: number; youtube?: string; dailies?: string; older?: string[]; bets?: string };
  director?: { model?: string; read_whole?: string[]; asks?: boolean; hour?: string; hears?: boolean; handover?: string[] };
};
export type Read = { settings: Settings } | { refused: string };

/** `?`: empty has a meaning of its own. `name`: empty stands for the default. */
type Kind = 'group' | 'name' | 'text' | 'texts' | 'named' | 'yes' | 'time' | 'folder' | 'folder?' | 'path' | 'path?' | 'paths'
  | readonly ['whole' | 'number', number, number?];
type Loose = Record<string, unknown>;

/** Every setting somebody knows, what it takes, and one that would be right. A group stands before what is in it. */
const SHAPE: readonly (readonly [string, Kind, string])[] = [
  ['name', 'name', '"My film"'],
  ['patron', 'name', '"the patron"'],
  ['strangers', ['whole', 0], '3'],
  ['since', 'time', '"2027-03-02 09:00"'],
  ['week', 'group', '{"aim": 96}'],
  ['week.starts', 'time', '"2027-03-01 09:00"'],
  ['week.ends', 'time', '"2027-03-08 09:00"'],
  ['week.from', ['number', 0, 100], '0'],
  ['week.aim', ['number', 0, 100], '96'],
  ['paths', 'group', '{"output": "studio/output"}'],
  ['paths.vision', 'folder', '"studio/vision"'],
  ['paths.departments', 'folder', '"studio/departments"'],
  ['paths.in_this_film', 'folder?', '"studio/vision/departments"'],
  ['paths.areas', 'folder', '"studio/areas"'],
  ['paths.knowledge', 'folder', '"studio/knowledge"'],
  ['paths.stock', 'folder', '"studio/stock"'],
  ['paths.masters', 'folder', '"studio/masters"'],
  ['paths.words', 'path', '"studio/words.md"'],
  ['paths.record', 'folder', '"studio/record"'],
  ['paths.verdicts', 'folder', '"studio/verdicts"'],
  ['paths.output', 'folder', '"studio/output"'],
  ['paths.shared_output', 'folder?', '"studio/output"'],
  ['paths.intake', 'folder', '"intake"'],
  ['paths.cache', 'folder', '"cache"'],
  ['paths.efforts', 'folder', '"studio/efforts"'],
  ['not_pieces', 'texts', '["code"]'],
  ['talks', 'texts', '["talks/director.jsonl"]'],
  ['read_whole', 'texts', '["the-work.md"]'],
  ['find', 'group', '{"also": [], "not": []}'],
  ['find.also', 'paths', '["studio/*.py"]'],
  ['find.not', 'paths', '["studio/knowledge"]'],
  ['also', 'group', '{"clock": {}, "show": []}'],
  ['also.clock', 'named', '{"BETS": "python bets.py"}'],
  ['also.show', 'texts', '["python look.py {file}"]'],
  ['queue', 'group', '{"seats": 4}'],
  ['queue.seats', ['whole', 1], '4'],
  ['queue.share', ['number', 0, 80], '25'],
  ['queue.ordinary', 'texts', '["all"]'],
  ['queue.frozen', 'folder?', '"cache/frozen"'],
  ['queue.living', 'paths', '["engine"]'],
  ['queue.may_read_living', 'paths', '["engine/release"]'],
  ['queue.code', 'texts', '[".show"]'],
  ['sweep', 'group', '{"days": 2}'],
  ['sweep.days', ['number', 0], '2'],
  ['share', 'paths', '["stock/sound"]'],
  ['peers', 'named', '{"next-door": "C:/films/next-door"}'],
  ['site', 'group', '{"port": 8791}'],
  ['site.port', ['whole', 1, 65_535], '8791'],
  ['site.youtube', 'path?', '"production/youtube.json"'],
  ['site.dailies', 'folder?', '"studio/dailies"'],
  ['site.older', 'paths', '["studio/shots"]'],
  ['site.bets', 'path?', '"studio/vision/bets.md"'],
  ['director', 'group', '{"asks": true}'],
  ['director.model', 'text', '"opus"'],
  ['director.read_whole', 'paths', '["studio/vision/the-work.md"]'],
  ['director.asks', 'yes', 'true'],
  ['director.hour', 'path?', '"studio/departments/production/checks/the-hour.md"'],
  ['director.hears', 'yes', 'false'],
  ['director.handover', 'texts', '["C:/notes/how-we-work.md"]'],
];

/** The value as it is taken, or what was found instead; `holds`: it is one thing in a list or a group. */
type Taken = { as: unknown } | { found: unknown; holds?: boolean };

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string';

function isTime(text: string): boolean {
  const found = /^(?:(\d{4})-(\d\d?)-(\d\d?) (\d\d?):(\d\d?)|(\d\d)-(\d\d) (\d\d):(\d\d))$/.exec(text);
  if (!found) return false;
  const parts = found.slice(1).filter((p) => p !== undefined).map(Number);
  const [year, month, day, hour, minute] = (parts.length === 4 ? [2000, ...parts] : parts) as [number, number, number, number, number];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate() && hour < 24 && minute < 60;
}

function list(v: unknown, one: (x: unknown) => string | undefined): Taken {
  if (!Array.isArray(v)) return { found: v };
  const all = v.map(one);
  const bad = all.indexOf(undefined);
  return bad < 0 ? { as: all } : { found: v[bad], holds: true };
}

function taken(kind: Kind, v: unknown): Taken {
  const as = (value: unknown): Taken => (value === undefined ? { found: v } : { as: value });
  if (typeof kind !== 'string') {
    const [sort, least, most = Infinity] = kind;
    return as(typeof v === 'number' && Number.isFinite(v) && v >= least && v <= most && (sort === 'number' || Number.isInteger(v)) ? v : undefined);
  }
  switch (kind) {
    case 'group': return as(isObject(v) ? v : undefined);
    case 'name': return as(isText(v) ? v.trim() : undefined);
    case 'text': return as(isText(v) ? v.trim() : undefined);
    case 'yes': return as(typeof v === 'boolean' ? v : undefined);
    case 'time': return as(isText(v) && (!v.trim() || isTime(v.trim())) ? v.trim() : undefined);
    case 'folder': case 'path': return as(insidePath(v));
    case 'folder?': case 'path?': return as(v === '' ? '' : insidePath(v));
    case 'paths': return list(v, insidePath);
    case 'texts': return list(v, (x) => (isText(x) ? x : undefined));
    case 'named': {
      if (!isObject(v)) return { found: v };
      const bad = Object.values(v).find((x) => !isText(x));
      return bad === undefined ? { as: v } : { found: bad, holds: true };
    }
  }
}

function right(kind: Kind): string {
  if (typeof kind !== 'string') {
    const [sort, least, most] = kind;
    return `a ${sort === 'whole' ? 'whole number' : 'number'} from ${least}${most === undefined ? '' : ` to ${most}`}`;
  }
  return {
    group: 'an object', name: 'text', text: 'text', texts: 'a list of texts', named: 'an object of texts', yes: 'true or false', time: 'a time, or empty',
    folder: 'a folder inside the production', 'folder?': 'a folder inside the production, or empty',
    path: 'a path inside the production', 'path?': 'a path inside the production, or empty', paths: 'a list of paths inside the production',
  }[kind];
}

/** How a sentence shows what was found: the same words in both halves. */
function shown(v: unknown): string {
  if (typeof v === 'string' || typeof v === 'boolean' || v === null) return JSON.stringify(v);
  if (typeof v !== 'number') return Array.isArray(v) ? 'a list' : 'an object';
  if (!Number.isFinite(v) || Math.abs(v) >= 1e15) return 'a far too large number';
  return Number.isInteger(v) ? String(v) : 'a number with a fraction';
}

/** The settings as they may be used, folders written one way; or the sentence for the first that may not. */
export function readSettings(text: string): Read {
  const page = text.replace(/^\uFEFF/, '');
  let all: unknown;
  try { all = page.trim() ? JSON.parse(page) : {}; } catch { return { refused: 'greenlight.json is not valid JSON: look for a comma, quote or bracket that is missing or too much.' }; }
  if (!isObject(all)) return { refused: 'greenlight.json must hold one object, like {"name": "My film"}.' };
  for (const [name, kind, like] of SHAPE) {
    const groups = name.split('.');
    const key = groups.pop()!;
    const holder = groups.reduce<Loose | undefined>((at, group) => at?.[group] as Loose | undefined, all);
    if (!holder || !Object.hasOwn(holder, key)) continue;
    const got = taken(kind, holder[key]);
    if (!('as' in got)) return { refused: `${name} in greenlight.json must be ${right(kind)}, like ${like}; it ${got.holds ? 'holds' : 'is'} ${shown(got.found)}.` };
    if (kind === 'name' && !got.as) delete holder[key];
    else holder[key] = got.as;
  }
  return { settings: all as Settings };
}

const DEFAULTS: Omit<Whole, 'week' | 'paths' | 'find' | 'also' | 'sweep'> = { name: 'the film', patron: 'the patron', strangers: 3, since: '', not_pieces: [], talks: [], read_whole: [], share: [], peers: {} };
/** A group is filled up key by key. */
export const withDefaults = (s: Settings): Whole => ({
  ...DEFAULTS, ...s, week: { starts: '', ends: '', from: 0, aim: 96, ...s.week }, paths: { ...FOLDERS, ...s.paths },
  find: { also: [], not: [], ...s.find }, also: { clock: {}, show: [], ...s.also }, sweep: { days: 2, ...s.sweep },
});

/** The page of settings with these peers, or with this shared, in it. Only that is written anew: the rest is somebody's own page and keeps its looks. */
export function withSetting<K extends 'peers' | 'share'>(text: string, name: K, value: Whole[K]): string {
  const page = text.replace(/^\uFEFF/, '');
  const wanted = { ...JSON.parse(page.trim() || '{}') as Loose, [name]: value };
  const group = `"${name}": ${jsonText(value, { indent: 2 }, 1)}`;
  const fits = (made: string): boolean => {
    try { return JSON.stringify(JSON.parse(made)) === JSON.stringify(wanted); } catch { return false; }
  };
  const tries = [
    page.replace(name === 'peers' ? /"peers"\s*:\s*\{[^{}]*\}/ : /"share"\s*:\s*\[[^[\]]*\]/, () => group),
    page.replace(/\s*\}\s*$/, () => `,\n  ${group}\n}\n`),
  ];
  return tries.find(fits) ?? `${jsonText(wanted, { indent: 2 })}\n`;
}

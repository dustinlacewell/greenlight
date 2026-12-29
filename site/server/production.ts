/**
 * The production this process serves: found once, by its settings file (docs/greenlight-json.md). GREENLIGHT_CONFIG names
 * a settings file, GREENLIGHT_PRODUCTION the folder of a production; else it is looked for from here upward.
 */
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { readExtras, type Extras } from './extras.ts';
import { DIR, insidePath, useFolders, useOlder, type Folders } from '../shared/folders.ts';

export const FILE = 'greenlight.json';
export const PORT = 8791;

export interface Production {
  root: string;
  name: string;
  /** what the crew calls the one person who owns the vision */
  patron: string;
  port: number;
  /** nothing is written into the production */
  readonly: boolean;
  /** which Claude the director is; empty: Claude Code's own choice */
  model: string;
  /** pages the director is handed whole, each time it starts */
  reads: readonly string[];
  /** false: the director never stops to ask whether it may do something */
  asks: boolean;
  /** the page the director is woken with every hour; empty: it is not */
  hour: string;
  /** what the patron does on the other pages wakes the director at once */
  hears: boolean;
  /** what only some productions have */
  extras: Extras;
}

export const production: Production = { root: process.cwd(), name: 'A production', patron: 'the patron', port: PORT, readonly: false, model: '', reads: [], asks: true, hour: '', hears: false, extras: {} };

type Env = Record<string, string | undefined>;
type Loose = Record<string, unknown>;

/** The settings file, and the top of the production it speaks of. */
export function findSettings(env: Env, from: string): { file?: string; root: string } {
  const named = env['GREENLIGHT_PRODUCTION'];
  const root = named && resolve(from, named);
  if (env['GREENLIGHT_CONFIG']) {
    const file = resolve(from, env['GREENLIGHT_CONFIG']);
    if (!existsSync(file)) throw new Error(`GREENLIGHT_CONFIG names a file that is not there: ${file}`);
    return { file, root: root || dirname(file) };
  }
  if (root) return existsSync(join(root, FILE)) ? { file: join(root, FILE), root } : { root };
  for (let at = resolve(from); ; at = dirname(at)) {
    if (existsSync(join(at, FILE))) return { file: join(at, FILE), root: at };
    if (dirname(at) === at) throw new Error(`no ${FILE} here or above: start the site in a production, or name one in GREENLIGHT_PRODUCTION`);
  }
}

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v);
const isPort = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 65_536;

/** What the settings say, with a default for each thing they leave out. Pure. */
export function readSettings(text: string, root: string, env: Env = {}): { production: Production; folders: Partial<Record<keyof Folders, unknown>> } {
  const all: unknown = text.trim() ? JSON.parse(text.replace(/^\uFEFF/, '')) : {};
  if (!isObject(all)) throw new Error(`${FILE} is not in its shape: it must hold one object`);
  const site = isObject(all['site']) ? all['site'] : {};
  const director = isObject(all['director']) ? all['director'] : {};
  const asked = Number(env['GREENLIGHT_PORT']);
  return {
    production: {
      root,
      name: typeof all['name'] === 'string' && all['name'].trim() ? all['name'].trim() : basename(root),
      patron: typeof all['patron'] === 'string' && all['patron'].trim() ? all['patron'].trim() : 'the patron',
      port: isPort(asked) ? asked : isPort(site['port']) ? site['port'] : PORT,
      readonly: env['GREENLIGHT_READONLY'] === '1',
      model: typeof director['model'] === 'string' ? director['model'].trim() : '',
      reads: (Array.isArray(director['read_whole']) ? director['read_whole'] : []).flatMap((v) => insidePath(v) || []),
      asks: director['asks'] !== false,
      hour: insidePath(director['hour']) ?? '',
      hears: director['hears'] === true,
      extras: readExtras(site),
    },
    folders: isObject(all['paths']) ? all['paths'] : {},
  };
}

export function openProduction(env: Env = process.env, from = process.cwd()): Production {
  const { file, root } = findSettings(env, from);
  const read = readSettings(file ? readFileSync(file, 'utf8') : '', root, env);
  Object.assign(production, read.production);
  useFolders(read.folders);
  useOlder(production.extras.older);
  // Small pictures are made for the browser even so: they are kept outside of the production then.
  if (production.readonly) process.env['GREENLIGHT_CACHE'] ??= join(tmpdir(), 'greenlight-site');
  return production;
}

/** A thread has its own memory: it is given the production along with its work. */
export interface ThreadData { root: string; production: Production; folders: Folders }
export const forThread = (root: string): ThreadData => ({ root, production: { ...production }, folders: { ...DIR } });
export function inThread(data: ThreadData): string {
  Object.assign(production, data.production);
  useFolders(data.folders);
  useOlder(data.production.extras.older);
  return data.root;
}

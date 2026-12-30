/**
 * The production this process serves: found once, by its settings file (docs/greenlight-json.md). GREENLIGHT_CONFIG names
 * a settings file, GREENLIGHT_PRODUCTION the folder of a production; else it is looked for from here upward.
 */
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { readExtras, type Extras } from './extras.ts';
import { DIR, useFolders, useOlder } from '../shared/folders.ts';
import { type Folders } from '../../core/formats/folders.ts';
import { readSettings as readFile } from '../../core/formats/settings.ts';
import { above, SETTINGS as FILE } from '../../core/production.ts';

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
  /** pages a director from outside is handed whole besides them; they may lie anywhere */
  handover: readonly string[];
  /** false: the director never stops to ask whether it may do something */
  asks: boolean;
  /** the page the director is woken with every hour; empty: it is not */
  hour: string;
  /** what the patron does on the other pages wakes the director at once */
  hears: boolean;
  /** folders of an area that are no pieces */
  notPieces: readonly string[];
  /** what only some productions have */
  extras: Extras;
}

export const production: Production = { root: process.cwd(), name: 'A production', patron: 'the patron', port: PORT, readonly: false, model: '', reads: [], handover: [], asks: true, hour: '', hears: false, notPieces: [], extras: {} };

type Env = Record<string, string | undefined>;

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
  const around = above(resolve(from));
  if (!around) throw new Error(`no ${FILE} here or above: start the site in a production, or name one in GREENLIGHT_PRODUCTION`);
  return { file: join(around, FILE), root: around };
}

const isPort = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 65_536;

/** The settings can't be used: the sentence says which, and `port` is where the site can still say it. */
export class SettingsRefused extends Error {
  readonly port: number;
  constructor(sentence: string, port: number) { super(sentence); this.port = port; }
}

/** The port alone, also of a file that is refused for something else. Pure. */
function portOf(text: string, env: Env): number {
  const asked = Number(env['GREENLIGHT_PORT']);
  if (isPort(asked)) return asked;
  try {
    const { port } = (JSON.parse(text.replace(/^\uFEFF/, '')) as { site?: { port?: unknown } }).site ?? {};
    return isPort(port) ? port : PORT;
  } catch { return PORT; }
}

/** What the settings say, with a default for each thing they leave out. Pure. */
export function readSettings(text: string, root: string, env: Env = {}): { production: Production; folders: Partial<Folders> } {
  const read = readFile(text);
  if ('refused' in read) throw new SettingsRefused(read.refused, portOf(text, env));
  const { name = basename(root), patron = 'the patron', paths = {}, site = {}, director = {}, not_pieces = [] } = read.settings;
  return {
    production: {
      root,
      name,
      patron,
      port: portOf(text, env),
      readonly: env['GREENLIGHT_READONLY'] === '1',
      model: director.model ?? '',
      reads: director.read_whole ?? [],
      handover: director.handover ?? [],
      asks: director.asks ?? true,
      hour: director.hour ?? '',
      hears: director.hears ?? false,
      notPieces: not_pieces,
      extras: readExtras(site),
    },
    folders: paths,
  };
}

/** The settings file as it stands now; empty where there is none. */
export function settingsNow(env: Env = process.env, from = process.cwd()): string {
  const { file } = findSettings(env, from);
  return file ? readFileSync(file, 'utf8') : '';
}

export function openProduction(env: Env = process.env, from = process.cwd()): Production {
  const { root } = findSettings(env, from);
  const read = readSettings(settingsNow(env, from), root, env);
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

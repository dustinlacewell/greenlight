/**
 * The production this process serves, found and read by the core (core/production.ts): here only what the site takes from
 * it, and the one object that holds it.
 */
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { readExtras, type Extras } from './extras.ts';
import { DIR, useFolders, useOlder } from '../shared/folders.ts';
import { type Folders } from '../../core/formats/folders.ts';
import { withDefaults, type Settings } from '../../core/formats/settings.ts';
import { openProduction as open, whereProduction, type Env } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { read } from '../../core/store/files.ts';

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

const isPort = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 65_536;

/** The settings can't be used: the sentence says which, and `port` is where the site can still say it. */
export class SettingsRefused extends Error {
  readonly port: number;
  constructor(sentence: string, port: number) { super(sentence); this.port = port; }
}

/** The environment has the last word on the port. Pure. */
function portOf(written: unknown, env: Env): number {
  const asked = Number(env['GREENLIGHT_PORT']);
  if (isPort(asked)) return asked;
  const port = (written as Settings | undefined)?.site?.port;
  return isPort(port) ? port : PORT;
}

/** What the file says, as far as it can be read at all: a file that is refused for something else still names its port. Pure. */
function roughly(text: string): unknown {
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return undefined; }
}

/** What the site takes from a production and its settings. Pure. */
export function viewOf(root: string, written: Settings, env: Env = {}): Production {
  const { patron, not_pieces } = withDefaults(written);
  const { name = basename(root), site = {}, director = {} } = written;
  return {
    root,
    name,
    patron,
    port: portOf(written, env),
    readonly: env['GREENLIGHT_READONLY'] === '1',
    model: director.model ?? '',
    reads: director.read_whole ?? [],
    handover: director.handover ?? [],
    asks: director.asks ?? true,
    hour: director.hour ?? '',
    hears: director.hears ?? false,
    notPieces: not_pieces,
    extras: readExtras(site),
  };
}

/** The settings file as it stands now; empty where there is none. */
export const settingsNow = (env: Env = process.env, from = process.cwd()): string => read(whereProduction(env, from).config);

export function openProduction(env: Env = process.env, from = process.cwd()): Production {
  const { root, config, craft } = whereProduction(env, from);
  let found;
  try { found = open(root, { config, craft }); } catch (e) {
    if (!(e instanceof Refused)) throw e;
    throw new SettingsRefused(e.message, portOf(roughly(read(config)), env));
  }
  Object.assign(production, viewOf(found.root, found.written, env));
  useFolders(found.paths);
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

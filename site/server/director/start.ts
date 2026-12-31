/** How the site finds and starts the director's program: the pieces of far.ts that touch this computer. */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { readInUse } from '../accounts/file.ts';
import { loadedBy } from '../base/imports.ts';
import type { Way } from './far.ts';
import { readInbox } from './inbox/file.ts';
import { wakeSettings } from './inbox/settings.ts';
import { cutOff, hostLog, keptIn, talkIn } from './keep.ts';
import { called } from '../deliver/called.ts';
import { hasPlans } from '../planned/store.ts';
import { lineOfProduction } from './link.ts';
import { settingsOf } from './settings.ts';

const SITE = join(import.meta.dirname, '..', '..');
/** From the folder of the site. */
const HOST = 'server/director/host.ts';
/** What makes the program too, although it is not imported: the packages it runs with, and the page that tells the director how to direct. */
const BESIDE = ['pnpm-lock.yaml', '../template/director-agent.md', '../template/maker-agent.md'];
const MOST_LOG = 1_000_000;

/**
 * Another number for other code of the director's own program, or for other settings of the production: then the program
 * that runs is one of yesterday. Only what the host loads and what stands beside it counts, so a change to a page or a thumbnail leaves it running.
 */
export function versionOf(settings: string, site = SITE, host = HOST): string {
  const hash = createHash('sha256').update(settings);
  const beside = BESIDE.filter((file) => existsSync(join(site, file)));
  for (const file of [...loadedBy(site, host), ...beside]) hash.update(file).update(readFileSync(join(site, file)));
  return hash.digest('hex').slice(0, 16);
}

/** The site's password is not for it, and it stands in the folder of the production: every path is given whole. */
export function hostsEnv(env: Record<string, string | undefined>, root: string, from = process.cwd()): Record<string, string | undefined> {
  const { GREENLIGHT_PASSWORD: _, ...rest } = env;
  const whole = (name: string) => (rest[name] ? { [name]: resolve(from, rest[name]) } : {});
  return { ...rest, ...whole('GREENLIGHT_CONFIG'), ...whole('GREENLIGHT_CACHE'), GREENLIGHT_PRODUCTION: resolve(from, root) };
}

function startHost(root: string, version: string): void {
  const log = hostLog(root);
  mkdirSync(dirname(log), { recursive: true });
  const long = (statSync(log, { throwIfNoEntry: false })?.size ?? 0) > MOST_LOG;
  const out = openSync(log, long ? 'w' : 'a');
  // On its own: neither the end of the site nor a new start of it touches the director.
  const child = spawn(process.execPath, [join(SITE, HOST), version], { cwd: root, env: hostsEnv(process.env, root), detached: true, windowsHide: true, stdio: ['ignore', out, out] });
  child.on('error', (e) => console.error('the director\'s program:', e.message));
  child.unref();
  closeSync(out);
}

/** Something lies in the inbox that was not handed over to its end. */
function mail(root: string): boolean {
  try { return readInbox(root).items.length > 0; } catch { return false; }
}
/** The settings ask for the hour, or for what is done on the pages. */
function asked(root: string): boolean {
  try { const { hears, hour } = wakeSettings(root); return hears || !!hour; } catch { return false; }
}

/** Who was called together may have something to say to it. */
function callsSomebody(root: string): boolean {
  try { return called(root); } catch { return false; }
}

/** `leads`: this site starts the program and puts a newer one in its place. Only one of the sites of a production may, or they would exchange it for ever. */
export function wayTo(root: string, leads = () => true): Way {
  const version = versionOf(settingsOf(root));
  return {
    line: () => lineOfProduction(root),
    version: () => (leads() ? version : undefined),
    start: () => { if (leads()) startHost(root, version); },
    // One from outside is heard only while the program runs. Whoever is to be woken by the hour, by a planned event or by the pages must be there to be woken.
    owed: () => leads() && (!!readInUse(root).outside || asked(root) || hasPlans(root) || callsSomebody(root) || mail(root) || cutOff(keptIn(root).read(), talkIn(root).read())),
  };
}

/** The site's side of the rooms: it sees to it that their program runs while a crew is called together, and says which code it wants. */
import { spawn } from 'node:child_process';
import { chmodSync, closeSync, mkdirSync, openSync, readFileSync, rmSync, statSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { writeWhole } from '../../../core/store/whole.ts';
import { lineOfProduction } from '../director/link.ts';
import { settingsOf } from '../director/settings.ts';
import { hostsEnv, versionOf } from '../director/start.ts';
import { ownFile } from '../own-file.ts';
import { called } from './called.ts';

const SITE = join(import.meta.dirname, '..', '..');
const HOST = 'server/deliver/host.ts';
const MOST_LOG = 1_000_000;
/** How often it is looked for a place that was called together. */
const LOOK = 5000;

/** Which copy they run from: a release spares it. */
export const roomsFile = (root: string): string => ownFile(root, 'rooms.json');
export const versionOfRooms = (root: string): string => versionOf(settingsOf(root), SITE, HOST);
const wanted = (root: string) => ownFile(root, 'rooms-version');
export const wantedVersion = (root: string): string | undefined => { try { return readFileSync(wanted(root), 'utf8').trim() || undefined; } catch { return undefined; } };

const lineOf = (root: string): string => lineOfProduction(root).replace('greenlight-director-', 'greenlight-rooms-');
const answers = (line: string): Promise<boolean> => new Promise((done) => {
  const socket = connect(line, () => { socket.destroy(); done(true); });
  socket.on('error', () => done(false));
});

/** One program for each production: whoever holds the line. It is let go with the program itself, however that ends. */
export async function alone(root: string): Promise<boolean> {
  const line = lineOf(root);
  if (await answers(line)) return false;
  // A socket file outlives a program that was killed; a pipe does not.
  if (process.platform !== 'win32') rmSync(line, { force: true });
  return new Promise((done) => {
    const server = createServer((socket) => socket.destroy());
    server.on('error', () => done(false));
    server.listen(line, () => { if (process.platform !== 'win32') chmodSync(line, 0o600); done(true); });
  });
}

function startHost(root: string, version: string): void {
  const log = ownFile(root, 'rooms.log');
  mkdirSync(dirname(log), { recursive: true });
  const out = openSync(log, (statSync(log, { throwIfNoEntry: false })?.size ?? 0) > MOST_LOG ? 'w' : 'a');
  // On its own: a new start of the site leaves the agents at their work.
  const child = spawn(process.execPath, [join(SITE, HOST), version], { cwd: root, env: hostsEnv(process.env, root), detached: true, windowsHide: true, stdio: ['ignore', out, out] });
  child.on('error', (e) => console.error('the program of the rooms:', e.message));
  child.unref();
  closeSync(out);
}

/** `leads`: one site of a production looks after it. Returns what ends the looking; the program goes on. */
export function keepRooms(root: string, leads: () => boolean = () => true): () => void {
  const version = versionOfRooms(root);
  let asking = false;
  const look = async () => {
    if (asking || !leads()) return;
    asking = true;
    try {
      if (wantedVersion(root) !== version) writeWhole(wanted(root), `${version}\n`);
      if (called(root) && !(await answers(lineOf(root)))) startHost(root, version);
    } catch (e) { console.error('the rooms:', (e as Error).message); }
    asking = false;
  };
  const timer = setInterval(() => void look(), LOOK);
  timer.unref();
  void look();
  return () => clearInterval(timer);
}

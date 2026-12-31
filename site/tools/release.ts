/**
 * Puts a tested copy of the last commit live: node tools/release.ts FOLDER
 *
 * The site and the director's program run from FOLDER/COMMIT, never from the checkout: so whoever works on Greenlight, the
 * director too, disturbs nothing that runs. FOLDER/live names the copy that runs; whatever keeps the site alive starts
 * `node server/start.ts` in FOLDER/$(cat FOLDER/live)/site, again each time it ends. Only the site is ended here. The
 * director works on, and moves to the new copy when nothing is in hand. If the new copy does not come up, the old one does.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { basename, delimiter, dirname, join, relative, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { roomsFile } from '../server/deliver/start.ts';
import { hostFile } from '../server/director/keep.ts';
import { openProduction } from '../server/production.ts';
import { FOLDER, whatRuns } from '../server/running.ts';
import { writeWhole } from '../../core/store/whole.ts';

const SHARDS = 4;
const GROUPS = 4;
const PATIENCE = 40_000;
type Env = Record<string, string | undefined>;
interface Ran { code: number; out: string }

function run(cwd: string, line: string, env: Env = process.env): Promise<Ran> {
  return new Promise((done) => {
    // Through the shell: pnpm is a script on Windows. Every line is written in this file.
    const child = spawn(line, { cwd, env, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    for (const from of [child.stdout, child.stderr]) from.on('data', (d) => { out += d; });
    child.on('close', (code) => done({ code: code ?? 1, out }));
  });
}
const say = (words: string) => console.log(`${new Date().toTimeString().slice(0, 8)} ${words}`);
async function must(what: string, ran: Promise<Ran>): Promise<string> {
  const { code, out } = await ran;
  if (code) throw new Error(`${what} went wrong. Nothing was changed.\n${out.trimEnd().split('\n').slice(-40).join('\n')}`);
  say(`${what}: done`);
  return out.trim();
}
/** The tests are for the code, not for the film whose settings are set here. */
const bare = (): Env => Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GREENLIGHT_')));

async function copyOf(commit: string, copy: string): Promise<void> {
  mkdirSync(copy, { recursive: true });
  const tar = relative(FOLDER, `${copy}.tar`).replaceAll('\\', '/');
  await must('the copy', run(FOLDER, `git archive --format=tar -o "${tar}" ${commit}`));
  await must('its files', run(copy, `tar -xf "../${basename(copy)}.tar"`));
  await rm(`${copy}.tar`, { force: true });
  await must('its packages', run(join(copy, 'site'), 'pnpm install --frozen-lockfile --prefer-offline', bare()));
}
const dealt = <T>(all: T[], hands: number): T[][] => Array.from({ length: hands }, (_, i) => all.filter((_, n) => n % hands === i)).filter((hand) => hand.length);
/** Every part is heard to its end: none is left running in the copy when another fails, and one run names all that is wrong. */
export async function heardOut(parts: Promise<unknown>[]): Promise<void> {
  const wrong = (await Promise.allSettled(parts)).flatMap((part) => part.status === 'rejected' ? [(part.reason as Error).message] : []);
  if (wrong.length) throw new Error(wrong.join('\n\n'));
}
async function tested(copy: string): Promise<void> {
  const [site, tests] = [join(copy, 'site'), join(copy, 'tests')];
  const python = process.platform === 'win32' ? 'python' : 'python3';
  await heardOut([
    must('the types', run(site, 'npx tsc --noEmit -p .', bare())),
    ...dealt(readdirSync(tests).filter((name) => /^test_\w+\.py$/.test(name)), GROUPS).map((files, i) =>
      must(`the tests of the command, part ${i + 1} of ${GROUPS}`, run(tests, `${python} -m unittest ${files.map((name) => name.slice(0, -3)).join(' ')}`, { ...bare(), PYTHONPATH: [join(copy, 'src'), tests].join(delimiter) }))),
    ...Array.from({ length: SHARDS }, (_, i) => must(`the tests of the site, part ${i + 1} of ${SHARDS}`, run(site, `npx vitest run --testTimeout=30000 --hookTimeout=30000 --shard=${i + 1}/${SHARDS}`, bare()))),
  ]);
  await must('the page', run(site, 'npx vite build', bare()));
}
const freePort = (): Promise<number> => new Promise((done) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address() as AddressInfo;
    server.close(() => done(port));
  });
});
const answers = async (port: number): Promise<boolean> => {
  try { return (await Promise.all(['/', '/api/departments', '/api/efforts'].map((path) => fetch(`http://127.0.0.1:${port}${path}`)))).every((r) => r.ok); } catch { return false; }
};
/** The new copy shows this very film once, for reading only and at another door, before it is given the real one. */
async function tried(copy: string): Promise<void> {
  const port = await freePort();
  const child = spawn(process.execPath, ['server/start.ts'], { cwd: join(copy, 'site'), env: { ...process.env, GREENLIGHT_READONLY: '1', GREENLIGHT_PORT: String(port) }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  for (const from of [child.stdout, child.stderr]) from.on('data', (d) => { out += d; });
  try {
    for (const until = Date.now() + PATIENCE; !(await answers(port)); await pause(300)) {
      if (child.exitCode !== null || Date.now() > until) throw new Error(`the new copy does not show the film. Nothing was changed.\n${out}`);
    }
  } finally { child.kill(); }
  say('it shows the film');
}

const nameOf = (file: string): string | undefined => { try { return readFileSync(file, 'utf8').trim() || undefined; } catch { return undefined; } };
/** The site is ended, and what keeps it alive starts the copy that is live now. */
async function begunAnew(root: string, name: string): Promise<boolean> {
  const before = whatRuns(root);
  if (!before) return false;
  try { process.kill(before.pid); } catch { /* it had ended */ }
  for (const until = Date.now() + PATIENCE; Date.now() < until; await pause(300)) {
    const now = whatRuns(root);
    if (now && now.pid !== before.pid && basename(now.folder) === name && await answers(now.port)) return true;
  }
  return false;
}
/** The copies nobody needs: not the one that runs, not the one before it, not the one the director runs from. Pure. */
export const goneBy = (names: string[], needed: (string | undefined)[]): string[] =>
  names.filter((name) => /^[0-9a-f]{12}$/.test(name) && !needed.includes(name));

/** The copy a program of its own still runs from, by the page it wrote of itself; none, where it never ran. */
export function runsFrom(page: string): string | undefined {
  try { return basename((JSON.parse(readFileSync(page, 'utf8')) as { folder: string }).folder); } catch { return undefined; }
}

async function release(place: string): Promise<void> {
  const { root } = openProduction();
  const [pointer, commit] = [join(place, 'live'), (await must('the last commit', run(FOLDER, 'git rev-parse --short=12 HEAD')))];
  if ((await run(FOLDER, 'git status --porcelain')).out.trim()) throw new Error('Something is not committed yet. Commit it first: only a commit goes live.');
  const [copy, before] = [join(place, commit), nameOf(pointer)];
  // The packages are linked by whole paths, so a copy is made where it stays, and marked when it is good.
  const good = join(copy, 'tested');
  if (!existsSync(good)) {
    await rm(copy, { recursive: true, force: true });
    await copyOf(commit, copy);
    await tested(copy);
    writeWhole(good, '');
  }
  await tried(copy);
  writeWhole(pointer, `${commit}\n`);
  if (!whatRuns(root)) return say(`${commit} is the copy to run. No site runs yet: start it.`);
  if (!(await begunAnew(root, commit))) {
    if (before) { writeWhole(pointer, `${before}\n`); await begunAnew(root, before); }
    throw new Error(before ? `The site did not come up from ${commit}. It runs from ${before} again.` : `The site did not come up from ${commit}. Does whatever keeps it alive start it from the copy named in ${pointer}?`);
  }
  say(`live: ${commit}. The director was not disturbed. Where its own code changed, it moves over when nothing is in hand.`);
  for (const name of goneBy(readdirSync(place), [commit, before, runsFrom(hostFile(root)), runsFrom(roomsFile(root))])) await rm(join(place, name), { recursive: true, force: true });
}

const asked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(import.meta.filename);
if (asked) {
  const place = process.argv[2];
  try {
    if (!place) throw new Error('node tools/release.ts FOLDER   (the folder in which the tested copies lie)');
    if (!existsSync(dirname(resolve(place)))) throw new Error(`${dirname(resolve(place))} is not there`);
    await release(resolve(place));
  } catch (e) { console.error((e as Error).message); process.exitCode = 1; }
}

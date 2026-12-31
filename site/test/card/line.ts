/** A production in a temporary folder with a line of its own, and programs that work in it. Nothing here touches a real one, and only programs of the test are ever ended. */
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { CardArgs } from '../../../card/command.ts';
import { holderOf, logged, type Page, waiting } from '../../../card/line.ts';
import { type Place, placeOf } from '../../../card/place.ts';
import { openProduction } from '../../../core/production.ts';
import { PYTHON } from './python.ts';

export interface Ended { code: number | null; out: string; err: string }
export interface Going { program: ChildProcess; said(): { out: string; err: string }; ended: Promise<Ended> }
const clean = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(GREENLIGHT_|PYTHONPATH|VITEST|NODE_OPTIONS)/.test(name)));
for (const name of Object.keys(process.env)) if (name.startsWith('GREENLIGHT_')) delete process.env[name]; // a real production must not be found from here
export const CLIENT = { PYTHONPATH: resolve(import.meta.dirname, '../../../card/client'), PYTHONDONTWRITEBYTECODE: '1' };
export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A release runs all tests at once, and then a first program can take half a minute to begin. */
export async function until<T>(look: () => T | Promise<T>, what = 'it', ms = 60_000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; ; await pause(25)) {
    const found = await look();
    if (found) return found as NonNullable<T>;
    if (Date.now() > end) throw new Error(`waited too long: ${what}`);
  }
}

export class TestLine {
  readonly top = realpathSync.native(mkdtempSync(join(tmpdir(), 'greenlight-line-')));
  readonly place: Place;
  readonly #started: ChildProcess[] = [];

  constructor(queue: object = {}) {
    this.write('greenlight.json', JSON.stringify({ name: 'Low tide', queue: { share: 0, ...queue } }));
    this.place = placeOf(openProduction(this.top));
  }

  write(path: string, text: string): string {
    const full = join(this.top, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    return full;
  }
  read(path: string): string { try { return readFileSync(join(this.top, path), 'utf8'); } catch { return ''; } }
  /** The rows of all programs. */
  beats(): string { return readdirSync(this.top).filter((name) => name.startsWith('beats-')).map((name) => this.read(name)).join(''); }
  json(path: string): any { const text = this.read(path).trim(); return text ? JSON.parse(text) : {}; }
  get rows() { return logged(this.place); }
  /** What stands in `holder`. */
  get page(): Partial<Page> { return this.json('cache/greenlight/queue/card/holder'); }
  holder(): Promise<Page | null | undefined> { return holderOf(this.place); }
  get waiting(): string[] { return waiting(this.place).map((t) => t.who); }

  start(program: string, args: string[], env: NodeJS.ProcessEnv = {}): Going {
    const child = spawn(program, args, { cwd: this.top, env: { ...clean(), ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    this.#started.push(child);
    let [out, err] = ['', ''];
    child.stdout.on('data', (part) => { out += part; });
    child.stderr.on('data', (part) => { err += part; });
    return { program: child, said: () => ({ out, err }), ended: new Promise((done) => child.on('close', (code) => done({ code, out: out.replaceAll('\r\n', '\n'), err: err.replaceAll('\r\n', '\n') }))) };
  }
  card(args: Partial<CardArgs>, env: NodeJS.ProcessEnv = {}): Going { return this.start(process.execPath, [join(import.meta.dirname, 'card.ts'), JSON.stringify(args)], env); }
  /** A job in the line: a Python text and its arguments. */
  job(who: string, text: string, more: Partial<CardArgs> = {}, env: NodeJS.ProcessEnv = {}): Going {
    return this.card({ does: 'run', who, what: 'a still', command: [PYTHON, '-c', text], ...more }, env);
  }
  python(text: string): Going { return this.start(PYTHON, ['-c', text], CLIENT); }

  /** The commands are ended; the jobs hear it from `go` and `end`, or are ended by the number that stands in the page. Then the folder goes. */
  async end(): Promise<void> {
    for (const child of this.#started) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    for (const file of ['go', 'end']) this.write(file, '');
    await until(() => { try { rmSync(this.top, { recursive: true, force: true }); return true; } catch { return false; } }, `nobody uses ${this.top}`);
  }
}

/** Programs write rows `NAME TIME` again and again while they are at work, each into a file of its own: on Windows two that append to one file tear each other's rows. */
export const BEATS = `import os,sys,time,subprocess
def beat(name): open(f"beats-{os.getpid()}.txt","a").write(f"{name} {time.time()}\\n")
def works(name,until="go",least=0):
    end=time.time()+least
    while beat(name) or time.time()<end or (until and not os.path.exists(until)): time.sleep(.01)
`;
/** The spans of work, in the order they began. A name that comes back begins a new one. */
export function spans(line: TestLine): string[] {
  const names = line.beats().split('\n').filter(Boolean).map((row) => row.split(' ')).sort((a, b) => Number(a[1]) - Number(b[1])).map(([name]) => name);
  return names.filter((name, i) => name !== names[i - 1]);
}

/** A production in a temporary folder with a line of its own, and programs that work in it. Nothing here touches a real one, and only programs of the test are ever ended. */
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { CardArgs } from '../../../card/command.ts';
import { Line } from '../../../card/connect.ts';
import { logged } from '../../../card/pages.ts';
import { type Place, placeOf } from '../../../card/place.ts';
import { answers } from '../../../card/system.ts';
import { openProduction } from '../../../core/production.ts';
import { PYTHON } from './both.ts';

export interface Ended { code: number | null; out: string; err: string }
export interface Going { program: ChildProcess; said(): { out: string; err: string }; ended: Promise<Ended> }
const clean = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(GREENLIGHT_|PYTHONPATH|VITEST|NODE_OPTIONS)/.test(name)));
for (const name of Object.keys(process.env)) if (name.startsWith('GREENLIGHT_')) delete process.env[name]; // a real production must not be found from here
export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A release runs all tests at once, and then a first program can take half a minute to begin. */
export async function until<T>(look: () => T | Promise<T>, what = 'it', ms = 45_000): Promise<NonNullable<T>> {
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
    this.place = { ...placeOf(openProduction(this.top)), linger: 2 };
  }

  write(path: string, text: string): string {
    const full = join(this.top, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    return full;
  }
  read(path: string): string { try { return readFileSync(join(this.top, path), 'utf8'); } catch { return ''; } }
  json(path: string): any { const text = this.read(path).trim(); return text ? JSON.parse(text) : {}; }
  get rows() { return logged(this.place.folder); }
  /** What stands on the page of the turn. */
  get turn(): any { return JSON.parse(readOf(join(this.place.folder, 'turn.json')) || '{}'); }

  start(program: string, args: string[], env: NodeJS.ProcessEnv = {}): Going {
    const child = spawn(program, args, { cwd: this.top, env: { ...clean(), GREENLIGHT_LINGER: '2', ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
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
  async status(): Promise<any> {
    const line = new Line(this.place);
    try { return await line.say(() => ({ ask: 'status' }), (a) => a); } finally { line.close(); }
  }

  /** Everything that was started ends by itself or by its number, then the folder goes. */
  async end(): Promise<void> {
    for (const child of this.#started) if (child.exitCode === null && child.signalCode === null) child.kill();
    const { seats = [] } = JSON.parse(readOf(join(this.place.folder, 'loaded.json')) || '{}');
    for (const { process: number } of [this.turn, ...seats].flatMap((t) => t.programs ?? [])) if (answers(number)) try { process.kill(number); } catch { /* it has just ended */ }
    await until(() => pipeIsGone(this), 'the broker ends', 30_000).catch(() => {});
    await until(() => { try { rmSync(this.top, { recursive: true, force: true }); return true; } catch { return false; } }, `nobody uses ${this.top}`);
  }
}
const readOf = (path: string): string => { try { return readFileSync(path, 'utf8'); } catch { return ''; } };
async function pipeIsGone({ place }: TestLine): Promise<boolean> {
  const { connect } = await import('node:net');
  return new Promise((done) => { const s = connect(place.address); s.once('connect', () => { s.destroy(); done(false); }); s.once('error', () => done(true)); });
}

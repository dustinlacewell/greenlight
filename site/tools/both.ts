/**
 * Proves that a command says and writes the same in Python and in TypeScript.
 *
 *     node tools/both.ts PRODUCTION [--in FOLDER] [--now "2027-03-02 14:05"] [COMMAND ...]
 *
 * It makes two small copies of the production below FOLDER, never touches the production itself, and takes the copies
 * away at the end. For each call in both/COMMAND.ts the Python runs in one copy and the TypeScript in the other, with the
 * same clock; then what they said, the exit code and every file are compared, byte for byte. `--now` is the time of the
 * newest line in the pages where it is not given. It leaves with 1 where they differ and nobody wanted it.
 */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { clockText, when } from '../../core/formats/times.ts';
import { openProduction, page, type Production } from '../../core/production.ts';
import { copyOf, restore, statesOf } from './both/copies.ts';
import type { Run, Runs } from './both/runs.ts';

const TOP = resolve(import.meta.dirname, '../..');
const LISTS = join(import.meta.dirname, 'both');
const HELPERS = ['clip', 'copies', 'named', 'runs'];
/** Each side keeps its own index of the pages; it can always be deleted. */
const THEIR_OWN = /\/greenlight\/find\.(sqlite|db)(-\w+)?$/;

type Side = 'old' | 'new';
const SIDES: readonly Side[] = ['old', 'new'];
interface Said { stdout: string; stderr: string; code: number }
type Seen = Said & { files: string };
type Part = keyof Seen;
const PARTS: readonly Part[] = ['stdout', 'stderr', 'code', 'files'];

const { values, positionals } = parseArgs({ allowPositionals: true, options: { in: { type: 'string' }, now: { type: 'string' } } });
const [where, ...only] = positionals;
if (!where) throw new Error('node tools/both.ts PRODUCTION [--in FOLDER] [--now "2027-03-02 14:05"] [COMMAND ...]');
const source = openProduction(where);
const now = (values.now && when(values.now, new Date())) || newestLine(source);
const home = resolve(values.in ?? join(tmpdir(), 'greenlight-both'));
/** What a command lays outside of the production lands beside the copies, and goes away with them. */
const temp = join(home, 'temp');
mkdirSync(temp, { recursive: true });

const copies = Object.fromEntries(SIDES.map((side) => [side, copyOf(source, join(home, side), now)])) as Record<Side, Production>;
try {
  process.exitCode = await compareAll();
} finally {
  for (const side of [...SIDES, 'temp']) rmSync(join(home, side), { recursive: true, force: true, maxRetries: 5 });
}

async function compareAll(): Promise<number> {
  const names = readdirSync(LISTS).map((file) => file.replace(/\.ts$/, '')).filter((name) => !HELPERS.includes(name) && (!only.length || only.includes(name)));
  let bad = 0;
  console.log(`${source.settings.name}, ${clockText(now)}`);
  const first = eachSide((side) => statesOf(copies[side].root));
  let states = first;
  for (const name of names) {
    const { default: runs } = await import(`./both/${name}.ts`) as { default: Runs };
    let equal = 0;
    const wrong: string[] = [];
    const wanted = new Map<string, string[]>(); // the calls by the reason
    for (const run of runs(copies.new, now)) {
      states = lay(run, states);
      const said = await Promise.all(SIDES.map((side) => call(side, run)));
      const after = eachSide((side) => statesOf(copies[side].root));
      const written = eachSide((side) => changedIn(states[side], after[side]));
      const files = [...new Set([...written.old, ...written.new])].sort();
      const [old, fresh] = SIDES.map((side, k): Seen => ({ ...said[k], files: files.map((file) => `--- ${file}\n${textOf(side, file)}`).join('\n') }));
      states = levelled(files, after);
      const told = judged(run, old, fresh);
      const typed = `greenlight ${run.typed.join(' ').slice(0, 100)}`;
      if (told.wrong.length) wrong.push([`  ${typed}`, ...told.wrong].join('\n    '));
      else if (!told.wanted.length) equal++;
      for (const why of told.wanted) wanted.set(why, [...(wanted.get(why) ?? []), typed]);
    }
    states = asItWas(first, states);
    const calls = new Set([...wanted.values()].flat()).size;
    console.log(`${name}: ${equal} the same${calls ? `, ${calls} with a wanted difference` : ''}${wrong.length ? `, ${wrong.length} DIFFERENT` : ''}`);
    for (const line of wrong) console.log(line);
    for (const [why, typed] of wanted) console.log(`  wanted, ${why}\n    ${typed.join('\n    ')}`);
    bad += wrong.length;
  }
  return bad ? 1 : 0;
}

// ---- one call

function call(side: Side, { typed, env = {} }: Run): Promise<Said> {
  const [program, ...first] = side === 'old' ? ['python', '-m', 'greenlight'] : [process.execPath, join(TOP, 'command', 'main.ts')];
  const bare = Object.entries(process.env).filter(([name]) => !name.startsWith('GREENLIGHT_'));
  const child = spawn(program, [...first, ...typed], {
    cwd: copies[side].root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...Object.fromEntries(bare), PYTHONPATH: join(TOP, 'src'), PYTHONDONTWRITEBYTECODE: '1', PYTHONHASHSEED: '0', GREENLIGHT_NOW: `${clockText(now).replace(' ', 'T')}:00`, TEMP: temp, TMP: temp, TMPDIR: temp, ...env },
  });
  const [stdout, stderr]: Buffer[][] = [[], []];
  child.stdout.on('data', (part: Buffer) => stdout.push(part));
  child.stderr.on('data', (part: Buffer) => stderr.push(part));
  // On Windows Python ends each printed line with \r\n and Node with \n; whoever reads it takes both.
  const text = (parts: Buffer[]): string => anywhere(side, Buffer.concat(parts).toString('utf8').replaceAll('\r\n', '\n'));
  return new Promise((done, failed) => child.on('error', failed).on('close', (code) => done({ stdout: text(stdout), stderr: text(stderr), code: code ?? -1 })));
}

/** The copies lie in two folders: a path that begins with one of them is told as if it were the same. */
function anywhere(side: Side, text: string): string {
  const { root } = copies[side];
  const known = text.replace(/ @ [0-9a-f]{8,}\]/g, ' @ here]') // ffmpeg tells a place in its memory
    .replace(/\bq-[0-9a-f]{8}\b/g, 'q-SIGN'); // `ask` draws the name of a question by chance
  const plain = looks(known);
  return [JSON.stringify(root).slice(1, -1), root, root.replaceAll('\\', '/')].reduce((out, path) => out.replaceAll(path, 'TOP'), plain);
}

/** A folder for one look has a name nobody can know before: it is told as LOOK, and the words that lie in it are told with it. */
function looks(text: string): string {
  const told = text.replace(/[^\s"'`]*[\\/]look-\w{6,}[\\/]read-me\.txt/g, (file) => `LOOK/read-me.txt, which says <<\n${existsSync(file) ? readFileSync(file, 'utf8') : '(nothing)'}>>`);
  return told.replace(/[^\s"'`]*[\\/]look-\w{6,}[\\/]/g, 'LOOK/');
}

// ---- what differs

function judged({ typed, wanted = {} }: Run, old: Seen, fresh: Seen): { wrong: string[]; wanted: string[] } {
  const reasons: Run['wanted'] = { ...everywhere(typed, old, fresh), ...wanted };
  const out: ReturnType<typeof judged> = { wrong: [], wanted: [] };
  for (const part of PARTS) {
    const [a, b, why] = [String(old[part]), String(fresh[part]), reasons[part]];
    if (a !== b) (why ? out.wanted : out.wrong).push(why ? `${part}: ${why}` : `${part}:${firstDifference(a, b)}`);
    else if (wanted[part]) out.wrong.push(`${part}: is the same now. Take the wanted difference off the list: ${why}`);
  }
  return out;
}
/** Wanted for every command. */
function everywhere(typed: string[], old: Said, fresh: Said): Run['wanted'] {
  if (typed.includes('--help') || typed.includes('-h') || typed[0] === 'help') return { stdout: 'the help page has another shape: the usage in one line, no list of words without an explanation' };
  return old.code === 2 && fresh.code === 2 ? { stderr: 'what was called wrongly is said in our own words, not in those of argparse' } : {};
}
function firstDifference(a: string, b: string): string {
  const [old, fresh] = [a.split('\n'), b.split('\n')];
  const at = old.findIndex((line, k) => line !== fresh[k]);
  const from = at < 0 ? old.length : at;
  const some = (lines: string[]) => lines.slice(from, from + 4).map((line) => line.slice(0, 300)).join('\n          ');
  return ` line ${from + 1}\n      old ${some(old)}\n      new ${some(fresh)}`;
}

// ---- the files

function eachSide<T>(of: (side: Side) => T): Record<Side, T> { return { old: of('old'), new: of('new') }; }
type States = Record<Side, Map<string, string>>;

function changedIn(before: Map<string, string>, after: Map<string, string>): string[] {
  return [...new Set([...before.keys(), ...after.keys()])].filter((file) => before.get(file) !== after.get(file) && !THEIR_OWN.test(file));
}
function textOf(side: Side, file: string): string {
  const full = join(copies[side].root, file);
  return existsSync(full) ? anywhere(side, readFileSync(full, 'utf8')) : '(it is gone)';
}

/** Pages a run wants to find, the same in both copies. */
function lay({ before = {} }: Run, states: States): States {
  for (const side of SIDES) for (const [file, text] of Object.entries(before)) {
    const full = join(copies[side].root, file);
    if (text === null) rmSync(full, { force: true });
    else { mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, text); utimesSync(full, now, now); }
  }
  return Object.keys(before).length ? eachSide((side) => statesOf(copies[side].root)) : states;
}
/** The next run begins alike in both: what was written has the time of our clock, and the new copy has what the old one has. */
function levelled(files: string[], after: States): States {
  for (const file of files) {
    const [old, fresh] = SIDES.map((side) => join(copies[side].root, file));
    if (!existsSync(old)) { rmSync(fresh, { force: true }); continue; }
    if (!existsSync(fresh) || !readFileSync(old).equals(readFileSync(fresh))) { mkdirSync(dirname(fresh), { recursive: true }); copyFileSync(old, fresh); }
    for (const full of [old, fresh]) utimesSync(full, now, now);
  }
  return files.length ? eachSide((side) => statesOf(copies[side].root)) : after;
}

/** Each command begins with the pages of the production itself. */
function asItWas(first: States, states: States): States {
  for (const side of SIDES) {
    restore(copies[side].root);
    for (const file of changedIn(first[side], states[side])) if (first[side].has(file)) utimesSync(join(copies[side].root, file), now, now);
  }
  return eachSide((side) => statesOf(copies[side].root));
}

/** The newest time in the pages that tell what happened. */
function newestLine(p: Production): Date {
  const pages = [p.pages.board, p.pages.begun, p.pages.gates, p.pages.sent, p.pages.notes, p.pages.wants].map((name) => page(p, name)).join('\n');
  const newest = (pages.match(/\d{4}-\d\d-\d\d \d\d:\d\d/g) ?? []).filter((t) => when(t, new Date())).sort().at(-1);
  return (newest && when(newest, new Date())) || new Date();
}

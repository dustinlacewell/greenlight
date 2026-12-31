/** `greenlight card`: one job at a time on the graphics card, in a fair order. command/commands/card.ts calls `run` with what was typed. */
import { join, relative } from 'node:path';
import { fixed } from '../core/formats/numbers.ts';
import { classOf } from '../core/rules/line.ts';
import type { Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { read } from '../core/store/files.ts';
import { makeCopy, pythonPath, readAllTheSame, watched } from './frozen.ts';
import { watchTheCard } from './health.ts';
import type { Way } from './job.ts';
import { holderOf, logged, now, waiting } from './line.ts';
import { CAME, CLASS, HOLDS, LINE, type Place, placeOf, SAID, SITS, WHAT, WHO } from './place.ts';
import { sendJob, type Told } from './send.ts';
import { queueOf } from './settings.ts';
import { startOf, which } from './which.ts';

export interface CardArgs {
  does: 'run' | 'send' | 'status' | 'log' | 'watch';
  who?: string; what?: string; program?: string; folders?: string[];
  line?: string; quick?: string; behind?: boolean; ownTurns?: boolean; onlyLook?: boolean; livingOk?: string; through?: string; once?: boolean;
  /** everything after -- */ command: string[];
}
type Env = Record<string, string | undefined>;
/** Everything outside of the program. */
export interface Edge { env: Env; /** where the caller stands */ folder: string; out(bytes: Uint8Array | string): Promise<void>; err(bytes: Uint8Array | string): Promise<void> }
const writeTo = (stream: NodeJS.WriteStream) => (bytes: Uint8Array | string): Promise<void> => new Promise((done) => { stream.write(bytes, () => done()); });
export const THIS_PROGRAM: Edge = { env: process.env, folder: process.cwd(), out: writeTo(process.stdout), err: writeTo(process.stderr) };

const TURNS_SHOWN = 30, LINES_SHOWN = 20, AN_ANSWER = 3000;
/** Written by a renderer after an error of the driver, taken away by a person. */
const STOPPED = 'warm-start-stopped.txt';

/** Gives the exit code. */
export async function run(production: Production, args: CardArgs, edge: Edge = THIS_PROGRAM): Promise<number> {
  const print = (words: string) => void edge.out(`${words}\n`);
  if (args.does === 'watch') return watchTheCard(!!args.once, edge.env, edge.folder, print);
  const place = placeOf(production, args.line);
  switch (args.does) {
    case 'status': return status(place, print);
    case 'log': return log(place, print);
    case 'send': return send(production, place, args, edge);
    case 'run':
      if (!args.who || !args.what || !args.command.length || args.program) throw new Refused('greenlight card run WHO "what" -- COMMAND');
      return start(production, place, args, args.command, edge.folder, pythonPath(edge.env), edge);
  }
}

// ---- sending
async function send(production: Production, place: Place, args: CardArgs, edge: Edge): Promise<number> {
  if (!args.who || !args.what || !args.program) throw new Refused('greenlight card send WHO "what" PROGRAM [FOLDER ...] -- [arguments of the program]');
  const say = (words: string) => edge.err(`${words}\n`);
  const copy = makeCopy(production, edge.env, args.who, args.program, args.folders ?? [], new Date());
  for (const words of copy.told) await say(words);
  if (copy.refused.length) {
    await say('These lines lead back to living code:');
    for (const { page, refusal: [line, words, why] } of copy.refused.slice(0, LINES_SHOWN)) await say(`  ${page}:${line}: ${words}   (${why})`);
    if (!args.livingOk) throw new Refused('Not sent. Take such paths from os.path.dirname(__file__), or say why it is safe: --living-ok "why"');
  }
  await edge.out(`copy: ${relative(production.root, copy.folder).replaceAll('\\', '/')}\n`);
  if (args.onlyLook) return 0;
  const through = args.through ? asWords(args.through) : [which('python', edge.env, edge.folder) ? 'python' : 'python3'];
  const code = await start(production, place, args, [...through, copy.program, ...args.command], production.root, watched(production, copy, edge.env), edge);
  for (const way of readAllTheSame(copy)) await say(`It read a living file while it ran: ${way}`);
  return code;
}

/** Its exit code, when it has had its turn. */
async function start(production: Production, place: Place, args: CardArgs, command: string[], folder: string, more: Env, edge: Edge): Promise<number> {
  const env = { ...edge.env, ...more, GREENLIGHT_PRODUCTION: production.root }, [who, what] = [args.who!, args.what!];
  const program = which(command[0], env, folder);
  if (!program) throw new Refused(`There is no program ${command[0]}.`);
  const words = { who, what, class: classOf(args.quick ?? edge.env[SAID], args.behind), came: now() };
  const told: Told = { out: edge.out, err: edge.err, say: (said) => void edge.err(`${said}\n`) };
  const way = wayOf(production, place, args, edge.env, told.say);
  const itsOwn = args.ownTurns && !('turn' in way) ? { [WHO]: who, [WHAT]: what, [CLASS]: words.class, [CAME]: String(words.came) } : {};
  return sendJob({ place, words, way, start: { ...startOf(program, command.slice(1), env), folder, env: { ...env, ...itsOwn, [LINE]: JSON.stringify(place) } } }, told);
}

function wayOf(production: Production, place: Place, args: CardArgs, env: Env, say: (words: string) => void): Way {
  const [folder, inside] = (env[HOLDS] ?? '').split('|');
  const whyNot = args.ownTurns && whyNotWarm(place, args.who!, queueOf(production).ordinary);
  if (whyNot) say(`An ordinary turn: ${whyNot}.`);
  if (inside && folder === place.folder) return { inside };
  if (!args.ownTurns || whyNot) return { turn: true };
  return env[SITS] === place.folder || inside ? { free: true } : { seat: true }; // whoever holds a turn must never wait for a seat: those who sit may be waiting for it
}

/** When nobody, or not this maker, may start warm: they take ordinary turns then, from their next start. */
function whyNotWarm({ folder }: Place, who: string, ordinary: string[]): string {
  const page = join(folder, STOPPED), trouble = read(page).trim();
  if (trouble) return `the warm start is stopped for all since an error of the driver: ${trouble}. Look, tell the director, then delete ${page}`;
  return ordinary.includes('all') || ordinary.includes(who) ? 'greenlight.json asks for ordinary turns (queue.ordinary)' : '';
}

/** The words of a command as a shell would read them: blanks part them, quotes hold them together. */
export function asWords(command: string): string[] {
  const out: string[] = [], part = /\s+|'([^']*)'|"((?:\\[\s\S]|[^"\\])*)"|\\([\s\S])|([^\s'"\\]+)|([\s\S])/g;
  let word: string | undefined;
  for (const [all, single, double, one, plain, open] of command.matchAll(part)) {
    if (open !== undefined) throw new Refused(`A quote in \`${command}\` has no end.`);
    if (/^\s/.test(all)) { if (word !== undefined) out.push(word); word = undefined; continue; }
    word = (word ?? '') + (single ?? double?.replace(/\\(["\\])/g, '$1') ?? one ?? plain);
  }
  return word === undefined ? out : [...out, word];
}

// ---- looking
async function status(place: Place, print: (words: string) => void): Promise<number> {
  const at = now(), holder = await holderOf(place, AN_ANSWER), seconds = (x: number) => fixed(Math.max(0, x), 0);
  print(holder ? `at work: ${holder.who}, ${holder.what}, for ${seconds(at - holder.since)} s` : holder === null ? `at work: somebody who does not answer; ${join(place.folder, 'holder')} says who` : 'at work: nobody');
  for (const t of waiting(place)) print(`waits: ${t.who}, ${t.what}, for ${seconds(at - t.came)} s${{ quick: '; a quick one', ordinary: '', behind: '; gives way to all' }[t.class]}`);
  const used = logged(place).reduce((sum, t) => sum + Math.max(0, Math.min(at, t.began + t.held) - Math.max(at - 3600, t.began)), 0) + (holder ? Math.min(3600, at - holder.since) : 0);
  print(`the last hour: ${seconds(Math.min(100, used / 36))} per cent of it somebody held the line`);
  const stopped = whyNotWarm(place, '', []);
  if (stopped) print(stopped);
  return 0;
}

async function log(place: Place, print: (words: string) => void): Promise<number> {
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const t of logged(place, TURNS_SHOWN)) {
    const at = Object.fromEntries(day.formatToParts(t.began * 1000).map(({ type, value }) => [type, value]));
    print(`${at['day']} ${at['month'].slice(0, 3)} ${at['hour']}:${at['minute']}  ${t.who}, ${t.what}: waited ${fixed(t.waited, 0)} s, held ${fixed(t.held, 0)} s, ${t.end ?? 'done'}`);
  }
  return 0;
}

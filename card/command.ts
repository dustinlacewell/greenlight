/** `greenlight card`: one job at a time on the graphics card, in a fair order. command/commands/card.ts calls `run` with what was typed. */
import { join, relative } from 'node:path';
import { fixed } from '../core/formats/numbers.ts';
import { read } from '../core/store/files.ts';
import type { Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { type Answer, Line } from './connect.ts';
import { makeCopy, pythonPath, readAllTheSame, watched } from './frozen.ts';
import { watchTheCard } from './health.ts';
import { OldLock } from './old-lock.ts';
import { logged, STOPPED } from './pages.ts';
import { BEHIND, CAME, HOLDS, type Place, placeOf, SAID, SITS, WHAT, WHO } from './place.ts';
import { sendJob, type Told, type Way } from './send.ts';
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

const TURNS_SHOWN = 30, LINES_SHOWN = 20;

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
  await noTimeLimit(place);
  const said = args.quick ?? edge.env[SAID];
  const told: Told = { out: edge.out, err: edge.err, say: (words) => void edge.err(`${words}\n`) };
  const way = wayOf(production, place, args, edge.env, told.say);
  const itsOwn = args.ownTurns && !('turn' in way) ? { [WHO]: who, [WHAT]: what, [CAME]: String(Date.now() / 1000), [SAID]: said ?? '', [BEHIND]: args.behind ? '1' : '' } : {};
  const starts = startOf(program, command.slice(1), env);
  return sendJob(place, { who, what, behind: !!args.behind, said }, { ...starts, folder, env: { ...env, ...itsOwn } }, way, told);
}

function wayOf(production: Production, place: Place, args: CardArgs, env: Env, say: (words: string) => void): Way {
  const cut = (env[HOLDS] ?? '').lastIndexOf('|'), [folder, inside] = [env[HOLDS]?.slice(0, cut), env[HOLDS]?.slice(cut + 1)];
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

/** A `timeout` round us would cut the job off on the card, in the middle of a launch: its clock runs while we wait. */
async function noTimeLimit(place: Place): Promise<void> {
  const above = await ask(place, 'above');
  if ((above['above'] as string[]).includes('timeout')) {
    throw new Refused('Not started: a `timeout` stands round this command, and would cut the job off on the card. Take it away; start the command in the background and wait for its end.');
  }
}
async function ask(place: Place, what: string): Promise<Answer> {
  const line = new Line(place);
  try { return await line.say(() => ({ ask: what }), (answer) => answer); } finally { line.close(); }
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
  const { now, turn, inside, waiting, why, outside, shut } = await ask(place, 'status');
  const isAtWork = turn?.is === 'going', seconds = (x: number) => fixed(x, 0);
  if (isAtWork) print(`at work: ${turn.who}, ${turn.what}, for ${seconds(now - turn.since)} s`);
  else if (outside) print(...outsider(place, outside));
  else print('at work: nobody');
  if (why) print(shut ? `nobody is let on: ${shut}` : why.replace('waiting: ', ''));
  for (const h of inside) print(`inside a turn: ${h.who}, ${h.what}`);
  for (const t of waiting) print(`waits: ${t.who}, ${t.what}, for ${seconds(now - t.came)} s; its turn takes about ${seconds(t.guess)} s${t.behind ? '; gives way to all' : ''}`);
  const used = logged(place.folder).reduce((sum, t) => sum + Math.max(0, Math.min(now, t.began + t.held) - Math.max(now - 3600, t.began)), 0) + (isAtWork ? Math.min(3600, now - turn.since) : 0);
  print(`the last hour: ${seconds(Math.min(100, used / 36))} per cent of it somebody held the line`);
  const stopped = whyNotWarm(place, '', []);
  if (stopped) print(stopped);
  return 0;
}
function outsider({ oldLock }: Place, outside: string): [string] {
  const gone = oldLock && new OldLock(oldLock).isFromBeforeTheStart() ? '\nIt is older than the last start of this computer, so its program is gone. If you are sure of that, delete it.' : '';
  return [`at work: ${outside}${/[.]$/.test(outside) ? '' : '.'}${gone}`];
}

async function log({ folder }: Place, print: (words: string) => void): Promise<number> {
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const t of logged(folder).slice(-TURNS_SHOWN)) {
    const at_ = Object.fromEntries(day.formatToParts(t.began * 1000).map(({ type, value }) => [type, value]));
    const word = t.broken ? `; said ${t.said} s and held far longer` : '';
    print(`${at_['day']} ${at_['month'].slice(0, 3)} ${at_['hour']}:${at_['minute']}  ${t.who}, ${t.what}: waited ${fixed(t.waited, 0)} s, held ${fixed(t.held, 0)} s, ${t.end ?? 'done'}${word}`);
  }
  return 0;
}

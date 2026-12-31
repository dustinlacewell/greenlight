#!/usr/bin/env node
/** The command `greenlight`: finds the production, hands it to one file of commands/, says what went wrong. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { findProduction } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import packageFile from '../package.json' with { type: 'json' };
import { asksForHelp, helpPage, Misused, parse, usage } from './args.ts';
import type { Command, World } from './command.ts';
import { tellWhatWaits } from './feeds.ts';
import { overview, SENTENCES } from './list.ts';
import { spawn } from './programs.ts';

/** Gives what the shell is given: 0, 1 for a no, 2 for a wrong use. */
export async function main(typed: readonly string[], world: World): Promise<number> {
  const [name, ...rest] = typed;
  if (!name || ['help', '-h', '--help'].includes(name)) return help(rest[0], world);
  if (['version', '--version'].includes(name)) { world.say(packageFile.version); return 0; }
  if (!SENTENCES.has(name)) { world.warn(`There is no command \`${name}\`.\n\n${overview()}`); return 2; }
  if (asksForHelp(rest)) return help(name, world);
  try {
    return await run(name, rest, world);
  } catch (e) {
    if (e instanceof Refused) { world.warn(e.message); return 1; }
    throw e;
  }
}

async function help(name: string | undefined, world: World): Promise<number> {
  const sentence = SENTENCES.get(name ?? '');
  if (!sentence) { world.say(overview()); return 0; }
  const found = await load(name!);
  if (!found) { world.warn(notYet(name!)); return 1; }
  world.say(helpPage(name!, `${sentence}\n\n${found.about}`, found.takes));
  return 0;
}

async function run(name: string, typed: string[], world: World): Promise<number> {
  const command = await load(name);
  if (!command) throw new Refused(notYet(name));
  const at = command.takesACommand ? typed.indexOf('--') : -1;
  const [own, behind] = at < 0 ? [typed, []] : [typed.slice(0, at), typed.slice(at + 1)];
  try {
    const args = parse(command.takes, own);
    if (command.anywhere) return await command.run(world as never, args, behind) || 0;
    const desk = { ...world, production: findProduction(world.env, world.folder) };
    const code = await command.run(desk, args, behind) || 0;
    await tellWhatWaits(desk);
    return code;
  } catch (e) {
    if (!(e instanceof Misused)) throw e;
    world.warn([`greenlight ${name}: ${e.message}`, ...usage(name, command.takes), `More: greenlight help ${name}`].join('\n'));
    return 2;
  }
}

/** Nothing: it has no file yet. */
async function load(name: string): Promise<Command | undefined> {
  const file = join(import.meta.dirname, 'commands', `${name}.ts`);
  if (!existsSync(file)) return undefined;
  return (await import(/* @vite-ignore */ pathToFileURL(file).href) as { default: Command }).default;
}
const notYet = (name: string): string => `\`greenlight ${name}\` has not been moved here yet. The Python has it: python -m greenlight ${name}`;

// ---- at the edge

/** GREENLIGHT_NOW lets the clock stand still, so that two runs can be compared (site/tools/both.ts). */
function clockOf(env: World['env']): () => Date {
  const fixed = env['GREENLIGHT_NOW'];
  return fixed ? () => new Date(fixed) : () => new Date();
}

/** A pipe takes the words later: the program must come to its end by itself, and never call `process.exit` after it said something. */
if (import.meta.main) {
  for (const stream of [process.stdout, process.stderr]) stream.on('error', (e: NodeJS.ErrnoException) => { if (e.code !== 'EPIPE') throw e; });
  process.on('SIGINT', () => process.exit(130));
  process.exitCode = await main(process.argv.slice(2), {
    now: clockOf(process.env), env: process.env, folder: process.cwd(), run: spawn, pause: (seconds) => setTimeout(1000 * seconds), input: () => text(process.stdin),
    say: (words = '') => { process.stdout.write(`${words}\n`); }, warn: (words) => { process.stderr.write(`${words}\n`); },
  });
}

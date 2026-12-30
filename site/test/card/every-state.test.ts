/**
 * Walks through every state that a small line can reach (world.ts says who lives there, search.ts what must hold), and then through
 * the same with a mistake built into a copy of `step`, to see that the search would find it. EVERY=1 also walks the larger worlds, for some minutes.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as turns from '../../../core/rules/turns.ts';
import { search } from './search.ts';
import type { Cast, Tools } from './world.ts';

const NOBODY: Cast = { still: false, behind: false, command: false, child: false, talks: false, breaks: false, small: false };
const cast = (there: Partial<Cast>): Cast => ({ ...NOBODY, ...there });

const WORLDS: [string, Cast][] = [
  ['two that take their own turns, one of them behind; no order of messages left out', cast({ still: true, behind: true, talks: true })],
  ['one of them, and its connection breaks by itself', cast({ still: true, talks: true, breaks: true })],
  ['one that starts another inside its turn', cast({ still: true, child: true, talks: true, small: true })],
  ['a job whose command is stopped, and one that loads', cast({ still: true, command: true, small: true })],
  ['all three, one of all may die', cast({ still: true, behind: true, command: true, small: true, deaths: 1 })],
];
const LARGE: [string, Cast][] = [
  ['a job, with two keepers that cross', cast({ command: true })],
  ['one that starts another; no order of messages left out', cast({ still: true, child: true, talks: true })],
  ['all three, two of all may die', cast({ still: true, behind: true, command: true, small: true, deaths: 2 })],
];

describe('every state a small line can reach', () => {
  it.each(process.env['EVERY'] ? [...WORLDS, ...LARGE] : WORLDS)('%s', (name, who) => {
    const { states, steps, wrong, way } = search(turns, who);
    console.log(`${states} states, ${steps} steps: ${name}`);
    expect({ wrong, way }).toEqual({ wrong: undefined, way: undefined });
  }, 300_000);
});

describe('a mistake in the protocol is found, by the shortest way to it', () => {
  it('a new broker forgets whose turn stands on the page', async () => {
    const step = await broken('turn: e.turn && { ...e.turn,', 'turn: undefined && { ...e.turn!,');
    const { wrong, way } = search(step, cast({ still: true, behind: true }));
    expect(wrong).toBe('the turn of still has ended without its word');
    expect(way).toMatchInlineSnapshot(`
      [
        "a broker begins",
        "still asks",
        "the broker hears from still: asks",
        "the broker dies",
        "a broker begins",
        "the broker has waited long enough for old ones",
        "still hears: {"turn":"yours","inside":false,"since":0}",
        "behind asks",
        "the broker hears from behind: asks; the broker dies after the first thing it does then",
      ]
    `);
  });

  it('the turn is free when only the command of the job is gone', async () => {
    const step = await broken('if (t.watch === door) t.watch = undefined;', 'if (t.watch === door) { this.#finish(t, "gone"); return; }');
    const { wrong, way } = search(step, cast({ still: true, command: true, small: true }));
    expect(wrong).toBe('the turn of k1 has ended without its word');
    expect(way).toMatchInlineSnapshot(`
      [
        "a broker begins",
        "command asks",
        "the broker hears from command: sends",
        "command dies",
        "k1 comes",
        "the broker hears from k1: mine",
        "k1 hears: {"turn":"yours","inside":false,"since":0}",
        "the broker sees the connection of command closed",
      ]
    `);
  });

  it('a second one may say `mine`', async () => {
    const step = await broken("if (t?.ticket === ticket && has(t.programs, d.program)) {\n      t.door = door;", 'if (t?.ticket === ticket && t.programs.length) {\n      t.door = door;');
    const { wrong, way } = search(step, cast({ command: true }));
    expect(wrong).toBe('two on the card: k1 and k2');
    expect(way).toMatchInlineSnapshot(`
      [
        "a broker begins",
        "command asks",
        "the broker hears from command: sends",
        "the broker has waited too long for the keeper",
        "k1 comes",
        "the broker hears from k1: mine",
        "k1 hears: {"turn":"yours","inside":false,"since":0}",
        "k2 comes",
        "the broker hears from k2: mine",
        "k2 hears: {"turn":"yours","inside":false,"since":0}",
      ]
    `);
  });
});

/** A copy of turns.ts in which `right` reads `wrong`. */
async function broken(right: string, wrong: string): Promise<Tools> {
  const rules = resolve(import.meta.dirname, '../../../core/rules'), text = readFileSync(join(rules, 'turns.ts'), 'utf8').replaceAll('\r\n', '\n');
  if (text.split(right).length !== 2) throw new Error(`turns.ts no longer reads: ${right}`);
  const folder = mkdtempSync(join(tmpdir(), 'greenlight-turns-'));
  try {
    const file = join(folder, 'turns.ts');
    writeFileSync(file, text.replace(right, wrong).replace(/from '\.\/(\w+\.ts)'/g, (_, name: string) => `from '${pathToFileURL(join(rules, name)).href}'`));
    return await import(/* @vite-ignore */ pathToFileURL(file).href) as Tools;
  } finally { rmSync(folder, { recursive: true, force: true }); }
}

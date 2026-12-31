/** A production as `greenlight init` lays it down, with nothing invented in it, and the command called on it as an agent calls it. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, rmdirSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import type { World } from '../../../command/command.ts';
import { main } from '../../../command/main.ts';

export const FILM = 'studio/output/harbour/first-boat/tilt-1.mp4';
export const LOOKED = ['I watched tilt-1.mp4 whole, two times', 'The rope is the best we have here', 'It wanted a rope that sings, second one',
  'Like many boats; the rope is ours', 'Second three, worth one more round', 'Back with one fault, the still second three'];
export const SHOWN = ['Whole, twice; second three is the worst', 'All three said that a boat falls over', 'A plain good fall, and a small one',
  'The mud is a stand-in, the message says so', 'Two lines, and it names the harbour', 'A heavy thing lands on one end first'];

/** Where the folders of `elsewhere` go, the longest name first. Its settings lie outside of it. */
const MOVES = [['studio/vision/departments', 'crew-here'], ['studio/vision', 'film'], ['studio/verdicts', 'film/verdicts'], ['studio/areas', 'slate'], ['studio/departments', 'crew']] as const;
const PATHS = { vision: 'film', areas: 'slate', verdicts: 'film/verdicts', departments: 'crew', in_this_film: 'crew-here' };

export type Fresh = Awaited<ReturnType<typeof fresh>>;

/** The clock is the true one. Names are those of the usual folders; `at` says where one lies. */
export async function fresh(world: Partial<World> = {}, elsewhere = false) {
  const top = mkdtempSync(join(tmpdir(), 'greenlight-fresh-')), root = join(top, 'low-tide');
  onTestFinished(() => rmSync(top, { recursive: true, force: true, maxRetries: 5 }));
  const env: World['env'] = {};
  const at = (name: string): string => {
    const move = elsewhere && MOVES.find(([from]) => name === from || name.startsWith(`${from}/`));
    return move ? move[1] + name.slice(move[0].length) : name;
  };
  const call = async (...typed: (string | number)[]): Promise<{ code: number; said: string }> => {
    const said: string[] = [], tell = (words = ''): void => { said.push(words); };
    const code = await main(typed.map(String), { now: () => new Date(), env, folder: existsSync(root) ? root : top, run: () => null, pause: async () => {}, input: async () => '', say: tell, warn: tell, ...world });
    return { code, said: said.join('\n') };
  };
  const must = (wanted: number) => async (...typed: (string | number)[]): Promise<string> => {
    const { code, said } = await call(...typed);
    expect(code, `${typed.join(' ')}\n${said}`).toBe(wanted);
    return said;
  };
  const read = (name: string): string => readFileSync(join(root, at(name)), 'utf8');
  const put = (name: string, text: string | Uint8Array): string => {
    mkdirSync(dirname(join(root, at(name))), { recursive: true });
    writeFileSync(join(root, at(name)), text);
    return name;
  };
  const change = (name: string, old: string, by: string): void => {
    expect(read(name)).toContain(old);
    put(name, read(name).replace(old, () => by));
  };
  const [yes, no] = [must(0), must(1)];

  await yes('init', root, '--name', 'Low Tide');
  let settings = join(root, 'greenlight.json');
  if (elsewhere) settings = moveAway(top, root, env);
  change('studio/vision/the-work.md', 'FILL THIS IN', 'The sea goes out and does not come back.');
  const settle = (more: object): void => writeFileSync(settings, JSON.stringify({ ...JSON.parse(readFileSync(settings, 'utf8')), ...more }));

  return {
    top, root, env, at, call, yes, no, read, put, change, settle,
    /** a file as if nobody had touched it for years */
    old: (name: string): void => utimesSync(join(root, at(name)), 1e9, 1e9),
    there: (name: string): boolean => existsSync(join(root, at(name))),
    async piece(): Promise<void> {
      await yes('new', 'area', 'harbour', 'The sea goes out and does not come back.');
      await yes('new', 'piece', 'harbour/first-boat', 'A rope goes tight, and a boat lies down on its side.');
    },
    /** All that `begin` hands to a maker. */
    async handed(job: string, ...more: string[]): Promise<string> {
      await yes('begin', job, ...more);
      return read(`cache/greenlight/begin/${job}.txt`);
    },
  };
}

function moveAway(top: string, root: string, env: World['env']): string {
  const settings = JSON.parse(readFileSync(join(root, 'greenlight.json'), 'utf8'));
  for (const [from, to] of MOVES) {
    if (!existsSync(join(root, from))) continue;
    mkdirSync(join(root, to), { recursive: true });
    for (const name of readdirSync(join(root, from))) renameSync(join(root, from, name), join(root, to, name));
    rmdirSync(join(root, from));
  }
  rmSync(join(root, 'greenlight.json'));
  const outside = join(top, 'settings.json');
  writeFileSync(outside, JSON.stringify({ ...settings, paths: PATHS }));
  Object.assign(env, { GREENLIGHT_PRODUCTION: root, GREENLIGHT_CONFIG: outside });
  return outside;
}

/** Who leans on whom where they may not, one line for each breach. Pure: text in, lines out. */
import { importsOf, pathOf } from '../server/base/imports.ts';

/** `file`: its path from the folder of the site; the core and the command lie beside it, at `../core` and `../command`. */
export interface Source { file: string; text: string }
interface Edge { from: string; to: string; runs: boolean }

const within = (...at: string[]) => (f: string): boolean => at.some((a) => f === a || f.startsWith(`${a}/`));
const AGENT_PROGRAM = '@anthropic-ai/claude-agent-sdk';

const TO_PEERS = '@number0/iroh';

const CORE = within('../core');
const PURE = within('../core/formats', '../core/rules');
const COMMAND = within('../command');
const SITE = within('server', 'shared', 'src', 'tools');

const RULES: [string, (e: Edge) => boolean][] = [
  ['shared stands alone', (e) => within('shared')(e.from) && within('server', 'src')(e.to)],
  ['the base leans on nothing of ours', (e) => within('server/base')(e.from) && within('server', 'shared', 'src')(e.to) && !within('server/base')(e.to)],
  ['the server does not know the pages', (e) => within('server')(e.from) && within('src')(e.to)],
  ['the pages run nothing of the server', (e) => within('src')(e.from) && within('server')(e.to) && e.runs],
  ['nobody inside leans on http', (e) => within('server')(e.from) && !within('server/http', 'server/start.ts')(e.from) && within('server/http')(e.to)],
  ['readers and models do not write', (e) => within('server/read', 'server/model')(e.from) && within('server/write')(e.to)],
  ['one file knows the agent program', (e) => e.to === AGENT_PROGRAM && e.from !== 'server/director/claude.ts'],
  ['one file knows the way to other computers', (e) => e.to === TO_PEERS && e.from !== 'server/peers/iroh.ts'],
  ['a model touches no disk, no process and no net', (e) => within('server/model')(e.from) && /^node:(fs|child_process|net|http)/.test(e.to)],
  ['the core leans on nothing outside of itself', (e) => CORE(e.from) && !CORE(e.to) && !e.to.startsWith('node:')],
  ['formats and rules lean on nothing but each other', (e) => PURE(e.from) && CORE(e.to) && !PURE(e.to) && e.to !== '../core/refused.ts'],
  ['formats and rules touch no disk, no process and no net', (e) => PURE(e.from) && /^node:(fs|child_process|net|http)/.test(e.to)],
  ['store knows no rule', (e) => within('../core/store')(e.from) && within('../core/rules')(e.to)],
  ['the command does not know the site', (e) => COMMAND(e.from) && SITE(e.to)],
  // It is started as it lies in the checkout, where nothing was installed.
  ['the command needs no package', (e) => COMMAND(e.from) && !SITE(e.to) && !/^(node:|\.\.\/)/.test(e.to)],
  ['the site does not know the command', (e) => SITE(e.from) && COMMAND(e.to)],
  ['no command leans on another', (e) => within('../command/commands')(e.from) && within('../command/commands')(e.to)],
];

/** The files that load each other in a ring, where the order of loading decides whether a value is there (Tarjan). */
function rings(files: string[], edges: Edge[]): string[][] {
  const next = new Map(files.map((f) => [f, [] as string[]]));
  for (const e of edges) if (e.runs && next.has(e.to)) next.get(e.from)!.push(e.to);
  const at = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], open = new Set<string>(), found: string[][] = [];
  const lower = (f: string, n: number) => low.set(f, Math.min(low.get(f)!, n));
  const visit = (f: string) => {
    at.set(f, at.size); low.set(f, at.get(f)!); stack.push(f); open.add(f);
    for (const to of next.get(f)!) {
      if (!at.has(to)) { visit(to); lower(f, low.get(to)!); } else if (open.has(to)) lower(f, at.get(to)!);
    }
    if (low.get(f) !== at.get(f)) return;
    const ring = stack.splice(stack.indexOf(f));
    for (const one of ring) open.delete(one);
    if (ring.length > 1 || next.get(f)!.includes(f)) found.push(ring.sort());
  };
  for (const f of files) if (!at.has(f)) visit(f);
  return found;
}

export function breaches(sources: Source[]): string[] {
  const edges = sources.flatMap(({ file, text }) => importsOf(text).map(({ to, runs }): Edge => ({ from: file, to: pathOf(file, to).replace(/^\.\.\/site\//, ''), runs })));
  const broken = RULES.flatMap(([rule, breaks]) => edges.filter(breaks).map((e) => `${rule}: ${e.from} -> ${e.to}`));
  return [...new Set([...broken, ...rings(sources.map((s) => s.file), edges).map((ring) => `a ring: ${ring.join(', ')}`)])].sort();
}

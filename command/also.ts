/** Programs of a production's own that greenlight runs at a fixed moment (greenlight.json: `also`). */
import { filled } from '../core/formats/text.ts';
import type { Desk } from './command.ts';
import { wordsOf, type Done } from './programs.ts';

const LONGEST = 600_000;

/** What the program said, line by line. One that fails says so; it never stops the command that asked it. `names`: what `{file}` in it stands for. */
export function linesOf({ production, run }: Pick<Desk, 'production' | 'run'>, command: string, names: Record<string, string> = {}): string[] {
  let done: Done | null;
  try {
    const [program, ...args] = shellWords(command).map((w) => filled(w, names));
    done = run(program, args, { folder: production.root, longest: LONGEST });
  } catch (e) { return [`\`${command}\` did not run: ${(e as Error).message}`]; }
  if (!done) return [`\`${command}\` did not run: there is no such program here`];
  const said = wordsOf(done.stdout).split('\n').filter((line) => line.trim());
  if (done.status === 0 || said.length) return said;
  return [`\`${command}\` failed: ${(wordsOf(done.stderr).trim() || 'it said nothing').split('\n').at(-1)}`];
}

/** One line as a shell takes it apart: at blanks, but not between quotes; `\` keeps the sign behind it as it is. */
export function shellWords(line: string): string[] {
  const parts = [...line.matchAll(/'([^']*)'|"((?:\\.|[^"\\])*)"|\\(.)|([^\s'"\\]+)|(\s+)|(.)/gs)];
  const out: string[] = [];
  let open = false;
  for (const [, single, double, escaped, plain, blank, stray] of parts) {
    if (stray !== undefined) throw new Error(stray === '\\' ? 'nothing stands behind its last `\\`' : 'a quote is not closed');
    if (blank !== undefined) { open = false; continue; }
    const piece = single ?? double?.replace(/\\(["\\])/g, '$1') ?? escaped ?? plain ?? '';
    if (open) out[out.length - 1] += piece; else out.push(piece);
    open = true;
  }
  return out;
}

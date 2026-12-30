/** Our one way to ask Windows what Node does not know: windows.ps1, hidden, one question after another. It is started by the first question, and ends after a quiet minute, or with us. */
import { type ChildProcessByStdio, spawn } from 'node:child_process';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { eachLine } from './lines.ts';

const LONGEST = 20_000, QUIET = 60_000;
const SHELL = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

export class Helper {
  #program?: ChildProcessByStdio<Writable, Readable, null>;
  #asked: ((answer: unknown) => void)[] = [];
  #quiet?: NodeJS.Timeout;
  readonly #stays: boolean;

  /** `stays`: it does not end by itself, for it holds what `gather` and `in` have found. */
  constructor(stays = false) { this.#stays = stays; }

  /** null: it can't be told, or not in time. */
  ask(question: string): Promise<unknown> {
    const program = this.#program ?? this.#start();
    clearTimeout(this.#quiet);
    return new Promise((answer) => {
      const late = setTimeout(() => this.end(), LONGEST); // its answers would no longer fit the questions
      this.#asked.push((said) => { clearTimeout(late); answer(said); this.#rest(); });
      program.stdin.write(`${question}\n`);
    });
  }

  end(): void {
    clearTimeout(this.#quiet);
    const [program, asked] = [this.#program, this.#asked];
    [this.#program, this.#asked] = [undefined, []];
    program?.stdin.end();
    program?.kill();
    for (const answer of asked) answer(null);
  }

  #start() {
    const program = spawn(SHELL, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(import.meta.dirname, 'windows.ps1')], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    const gone = () => { if (this.#program === program) this.end(); };
    program.on('error', gone).on('exit', gone);
    program.stdin.on('error', gone);
    eachLine(program.stdout, (line) => { if (this.#program === program) this.#asked.shift()?.(parsed(line)); });
    program.unref();
    return (this.#program = program);
  }

  #rest(): void {
    clearTimeout(this.#quiet);
    if (!this.#asked.length && !this.#stays) this.#quiet = setTimeout(() => this.end(), QUIET).unref();
  }
}

const parsed = (line: string): unknown => { try { return JSON.parse(line); } catch { return null; } };

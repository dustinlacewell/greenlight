/** The model and effort they chose for the director: kept on this disk, and handed to the session between two turns, never in one. */
import { readFileSync } from 'node:fs';
import type { Size } from '../../shared/director.ts';
import { samePair, type ModelNews, type Pair } from '../../shared/models.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { isPair, tooSmallWords } from './grid.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import { masked } from './mask.ts';
import type { Session } from './runner.ts';

/** `ran`: what the session was last set to; a new start of the program begins with that, and changes from there. */
export interface KeptPair { chosen?: Pair; ran?: Pair }
export interface PairFile { read(): KeptPair; write(kept: KeptPair): void }
export function pairFile(root: string): PairFile {
  const path = ownFile(root, DIR.cache, 'model.json');
  return {
    read() {
      try {
        const { chosen, ran } = JSON.parse(readFileSync(path, 'utf8')) as KeptPair;
        return { ...(isPair(chosen) ? { chosen } : {}), ...(isPair(ran) ? { ran } : {}) };
      } catch { return {}; }
    },
    write: (kept) => writeWhole(path, `${JSON.stringify(kept)}\n`),
  };
}

/** Words of the patron may wait behind this: a program that does not answer holds nothing up for longer. */
const PATIENCE = 15_000;
function within<T>(answer: Promise<T>, patience: number): Promise<T> {
  let late: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([answer, new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('Claude Code did not answer')), patience); })]).finally(() => clearTimeout(late));
}

interface Parts { patience?: number; file: PairFile; show(news: ModelNews | undefined): void; say(words: string): void }
export function pairs({ file, show, say, patience = PATIENCE }: Parts) {
  function tell(): void {
    const { chosen, ran } = file.read();
    show(chosen && { chosen, ...(samePair(chosen, ran) ? {} : { waits: chosen }) });
  }
  /** The talk would be cut at once by a model that holds less than it is long. */
  const shortens = (size: Awaited<ReturnType<Session['size']>>, before: Size | undefined): boolean =>
    size?.window !== undefined && size.used >= size.window && !(before?.window !== undefined && before.used >= before.window);

  return {
    tell,
    choose(pair: Pair): void { file.write({ ...file.read(), chosen: pair }); tell(); },
    waits(): boolean { const { chosen, ran } = file.read(); return !!chosen && !samePair(chosen, ran); },
    /** What a session begins with. A new talk takes what was chosen at once; an old one is changed when it is open, so that its length can be seen. */
    first(old: boolean): Pair | undefined {
      const { chosen, ran } = file.read();
      if (old) return ran;
      if (chosen) { file.write({ chosen, ran: chosen }); tell(); }
      return chosen;
    },
    /** Between two turns. What does not work is taken back whole, and said in one line. */
    async settle(session: Session): Promise<void> {
      const { chosen, ran } = file.read();
      if (!chosen || samePair(chosen, ran)) return;
      const before = await within(session.size(), patience).catch(() => undefined);
      let why: string | undefined;
      try {
        await within(session.use(chosen), patience);
        const after = await within(session.size(), patience).catch(() => undefined);
        if (shortens(after, before)) why = tooSmallWords('that model', after!.used, after!.window!);
      } catch (e) { why = masked((e as Error).message) || 'Claude Code did not take it'; }
      const newer = file.read().chosen;
      if (why === undefined) file.write({ chosen: newer, ran: chosen });
      else {
        const back = ran ?? (before?.model ? { model: before.model, ...(before.effort ? { effort: before.effort } : {}) } : undefined);
        if (back) await within(session.use(back), patience).catch(() => { /* it never left it */ });
        // What they chose meanwhile stands, and gets its own turn.
        file.write({ ...(samePair(newer, chosen) ? (ran ? { chosen: ran } : {}) : { chosen: newer }), ...(ran ? { ran } : {}) });
        say(`The director's model was not changed: ${why.replace(/\.$/, '')}.`);
      }
      tell();
    },
  };
}

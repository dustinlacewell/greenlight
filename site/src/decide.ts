/** A button pressed with what it changes and one note in their name. Ctrl+Z takes both back, and a note says so. */
import { tookBackLine } from '../../core/formats/answers.ts';
import type { OpResult, TimelineOp } from '../shared/types.ts';
import { post } from './api.ts';
import type { Steering } from './steering.ts';

export interface Decision {
  shot: string;
  /** the change to the film's shape that the button makes, if it makes one */
  op?: TimelineOp;
  line: string;
  /** the film the note is about */
  file?: string;
  /** pictures that go with the note */
  pictures?: string[];
  done: string;
}

/** True when both are written, so that the words may leave the field. */
export async function decide({ shot, op, line, file, pictures, done }: Decision, steering: Steering): Promise<boolean> {
  const note = (words: string, sent?: string[]) => post('note', { id: shot, words, pictures: sent, file, named: !!file });
  let back: OpResult | undefined;
  try {
    if (op) back = await post<OpResult>('op', op);
  } catch (e) {
    steering.fail(`Nothing is written down: ${(e as Error).message}`);
    return false;
  }
  const revert = async () => { if (back) await post('op', back.inverse); };
  try {
    await note(line, pictures);
  } catch (e) {
    if (back) steering.remember(revert);
    steering.fail(`${back ? 'The rest is saved. ' : ''}Your note is NOT written down: ${(e as Error).message}`);
    return false;
  }
  steering.remember(async () => { await revert(); await note(tookBackLine(line)); });
  steering.saved(done);
  return true;
}

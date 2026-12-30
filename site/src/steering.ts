/** Changes to the film's shape, with their way back (ctrl+z), and what is said of them in passing (toast/). */
import { useMemo } from 'react';
import type { OpResult, TimelineOp } from '../shared/types.ts';
import { post } from './api.ts';
import { toasts } from './toast/toasts.ts';

type Step = () => Promise<unknown>;
/** One place for what a press led to: the newest takes the place of the one before it. */
const KEY = 'steering';

function makeSteering() {
  const back: Step[] = [];
  const say = (words: string) => toasts.tell(KEY, { words });
  const fail = (words: string) => toasts.tell(KEY, { words, kind: 'wrong' });
  async function take(step: Step | undefined): Promise<void> {
    if (!step) return say('Nothing to undo');
    const at = back.lastIndexOf(step);
    if (at < 0) return;
    back.splice(at, 1);
    try {
      await step();
      say('Undone');
    } catch (e) { fail((e as Error).message); }
  }
  const undo = () => take(back.at(-1));
  /** a change made elsewhere, with its own way back */
  const remember = (step: Step) => { back.push(step); };
  /** said of the change that was remembered last, with its Undo */
  const saved = (words: string) => {
    const step = back.at(-1);
    toasts.tell(KEY, { words, act: step && { name: 'Undo', do: () => void take(step) } });
  };
  const apply = async (op: TimelineOp, message = 'Saved'): Promise<string | undefined> => {
    try {
      const result = await post<OpResult>('op', op);
      remember(() => post('op', result.inverse));
      saved(message);
      return result.id;
    } catch (e) { fail((e as Error).message); }
  };
  return { apply, undo, remember, say, saved, fail };
}
export type Steering = ReturnType<typeof makeSteering>;
export const useSteering = (): Steering => useMemo(makeSteering, []);

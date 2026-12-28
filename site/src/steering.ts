/** Changes to the film's shape, with their way back (ctrl+z), and the one line that says what happened. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OpResult, TimelineOp } from '../shared/types.ts';
import { post } from './api.ts';

export function useSteering() {
  const [said, setSaid] = useState('');
  const back = useRef<(() => Promise<unknown>)[]>([]);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(''), 6000);
    return () => clearTimeout(t);
  }, [said]);
  const apply = useCallback(async (op: TimelineOp, message = 'Saved. Ctrl+Z takes it back.'): Promise<string | undefined> => {
    try {
      const result = await post<OpResult>('op', op);
      back.current.push(() => post('op', result.inverse));
      setSaid(message);
      return result.id;
    } catch (e) {
      setSaid((e as Error).message);
    }
  }, []);
  const undo = useCallback(async () => {
    const step = back.current.pop();
    if (!step) return setSaid('Nothing to take back.');
    try {
      await step();
      setSaid('Taken back.');
    } catch (e) {
      setSaid((e as Error).message);
    }
  }, []);
  /** a change made elsewhere, with its own way back */
  const remember = useCallback((step: () => Promise<unknown>) => { back.current.push(step); }, []);
  return { apply, undo, remember, said, say: setSaid, hush: () => setSaid('') };
}
export type Steering = ReturnType<typeof useSteering>;

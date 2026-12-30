/** What the keeper of the film's order has to say, on whatever page they are by then. What is not saved stays told. */
import { useEffect } from 'react';
import { toasts } from '../toast/toasts.ts';
import { useStanding } from '../toast/use.ts';
import { useKeeper } from './useKeeper.ts';

export function useKeptTold(): void {
  const { said, stuck, hush } = useKeeper();
  useStanding('cut', said && stuck ? { words: said, kind: 'wrong' } : undefined);
  useEffect(() => {
    if (!said || stuck) return;
    toasts.tell('cut-changed', { words: said });
    hush();
  }, [said, stuck, hush]);
}

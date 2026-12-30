/** What a component has to say in passing. */
import { useEffect } from 'react';
import { makeLine } from './line.ts';
import { toasts, type Told } from './toasts.ts';

const line = makeLine(toasts);

/** The state of one line to the server, for as long as the component listens on it. */
export function useLineTold(of: string, lost: boolean): void {
  useEffect(() => { line(of, lost ? 'lost' : 'open'); }, [of, lost]);
  useEffect(() => () => line(of, 'closed'), [of]);
}

/** Something that lasts: there while `told` is, and gone with it. Put away by hand it stays away until its words change. */
export function useStanding(key: string, told: Told | undefined): void {
  const { words, kind, act } = told ?? {};
  useEffect(() => {
    if (words) toasts.tell(key, { words, kind, act: act && { name: act.name, do: act.do }, stands: true });
    // Anew only when what is read or can be pressed changed, not with each drawing.
  }, [key, words, kind, act?.name]);
  useEffect(() => { if (!words) toasts.drop(key); }, [key, words]);
  useEffect(() => () => toasts.drop(key), [key]);
}

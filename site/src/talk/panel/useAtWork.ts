/** What the panel shows. It is asked for while the panel is open: at once, every few seconds, and when the talk tells that somebody came or went. */
import { useEffect, useState } from 'react';
import type { AtWorkNow, Output } from '../../../shared/at-work.ts';
import { NOTHING } from './work.ts';

const EVERY = 4000;
export function useAtWork(open: boolean, changed: string): AtWorkNow {
  const [at, setAt] = useState<AtWorkNow>(NOTHING);
  useEffect(() => {
    if (!open) return;
    let here = true;
    const ask = () => fetch('/api/director/at-work').then(async (r) => { if (r.ok && here) setAt((await r.json()) as AtWorkNow); }).catch(() => { /* what was known stays */ });
    void ask();
    const beat = setInterval(ask, EVERY);
    return () => { here = false; clearInterval(beat); };
  }, [open, changed]);
  return at;
}
/** The end of what a program has written, while its row is open. */
export function useOutput(id: string): Output | undefined {
  const [output, setOutput] = useState<Output>();
  useEffect(() => {
    let here = true;
    const ask = () => fetch(`/api/director/at-work/output?id=${encodeURIComponent(id)}`).then(async (r) => { if (here) setOutput(r.ok ? ((await r.json()) as Output) : { text: '', cut: false }); }).catch(() => { /* what was known stays */ });
    void ask();
    const beat = setInterval(ask, EVERY);
    return () => { here = false; clearInterval(beat); };
  }, [id]);
  return output;
}

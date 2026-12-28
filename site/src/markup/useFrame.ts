/** The picture of one frame. The one before it stays up until the next has come; those beside it are asked for early. */
import { useEffect, useState } from 'react';
import { stepped, type Rate } from '../../shared/frame.ts';
import { load } from './load.ts';

/** `url`: the picture to show. "waits": the frame that is meant is not there yet. */
export interface FrameState { url?: string; state: 'waits' | 'here' | 'gone' }

/** Quick steps ask for the last of them alone. */
const PAUSE = 60;

const urlOf = (file: string, v: number, second: number) =>
  `/api/frame?p=${encodeURIComponent(file)}&s=${second.toFixed(3)}&v=${Math.round(v)}`;

/** `rate`: nothing until the film's own is known. The frame does not wait for it, only those beside it do. */
export function useFrame(file: string, v: number, second: number, rate?: Rate): FrameState {
  const [shown, setShown] = useState<{ url?: string; gone?: string }>({});
  const url = urlOf(file, v, second);
  const known = !!rate;
  useEffect(() => {
    let alive = true;
    const wait = setTimeout(() => load(url).then(() => {
      if (!alive) return;
      setShown({ url });
      if (rate) for (const by of [1, -1]) void load(urlOf(file, v, stepped(second, by, rate))).catch(() => {});
    }, () => { if (alive) setShown((was) => ({ ...was, gone: url })); }), PAUSE);
    return () => { alive = false; clearTimeout(wait); };
  }, [url, known]);
  if (shown.gone === url) return { state: 'gone' };
  return { url: shown.url, state: shown.url === url ? 'here' : 'waits' };
}

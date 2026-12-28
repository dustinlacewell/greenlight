/** A picture to draw on: the light copy first, then the file itself, whose own dots one needs to mark a small thing. */
import { useEffect, useState } from 'react';
import { fileUrl, thumbUrl } from '../api.ts';
import { load } from './load.ts';
import type { FrameState } from './useFrame.ts';

interface Shown { url?: string; shape?: number; whole?: boolean; gone?: boolean }

/** `near`: they look closely, or the line is a fast one: the file itself is wanted. `shape`: height over width, once known. */
export function usePicture(file: string, v: number, near: boolean): { frame: FrameState; shape?: number } {
  const [shown, setShown] = useState<Shown>({});
  useEffect(() => {
    let alive = true;
    const come = (url: string, whole: boolean) => load(url).then((p) => {
      // The file itself is never put away for the light copy that came after it. The shape stays: nothing moves under a line.
      if (alive) setShown((was) => (was.whole && !whole ? was : { url, whole, shape: was.shape ?? p.naturalHeight / p.naturalWidth }));
    });
    const light = come(thumbUrl(file, v, 1280), false);
    const own = near ? come(fileUrl(file, v), true) : light.catch(() => come(fileUrl(file, v), true));
    void Promise.allSettled([light, own]).then((all) => {
      if (alive && all.every((one) => one.status === 'rejected')) setShown((was) => (was.url ? was : { gone: true }));
    });
    return () => { alive = false; };
  }, [file, v, near]);
  return { frame: { url: shown.url, state: shown.url ? 'here' : shown.gone ? 'gone' : 'waits' }, shape: shown.shape };
}

/** The lines of an address: the newest, kept fresh, and the older ones that were asked for under them. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Line, Lines } from '../../shared/effort.ts';
import { useAsked } from '../ui/useAsked.ts';
import { joined } from './joined.ts';

const EVERY = 6000;

export interface HeldLines { lines?: Line[]; more: boolean; older: () => void; lost: boolean; none: boolean }

export function useLines(url: string, again?: unknown): HeldLines {
  const { got, lost, none } = useAsked<Lines>(url, { every: EVERY, again });
  const [under, setUnder] = useState<{ url: string; lines: Line[]; older?: number }>();
  const busy = useRef(false);
  const own = under?.url === url ? under : undefined;
  const next = own ? own.older : got?.older;
  useEffect(() => { busy.current = false; }, [url]);
  const older = useCallback(async () => {
    if (busy.current || next === undefined) return;
    busy.current = true;
    try {
      const answer = await fetch(`${url}${url.includes('?') ? '&' : '?'}before=${next}`);
      if (answer.ok) {
        const page = await answer.json() as Lines;
        setUnder((u) => ({ url, lines: [...(u?.url === url ? u.lines : got?.lines ?? []), ...page.lines], older: page.older }));
      }
    } catch { /* it is asked again when they come near the end again */ }
    busy.current = false;
  }, [url, next, got]);
  return { lines: got && joined(got.lines, own?.lines ?? []), more: next !== undefined, older, lost, none };
}

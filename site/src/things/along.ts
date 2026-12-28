/** The row of pictures a page shows, so that what is opened from it can step on to the next one. The page says what it holds; the layer over it asks. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { swap } from './open.ts';
import { fileThing } from './thing.ts';
import type { Turn } from './useTurn.ts';

let row: string[] = [];
const heard = new Set<() => void>();
function hold(next: string[]): void { row = next; heard.forEach((tell) => tell()); }

/** Called by the page, with all it holds in the order it shows it, also what is not drawn yet. */
export function useRow(files: string[]): void {
  const key = files.join('\n');
  useEffect(() => { hold([...new Set(key ? key.split('\n') : [])]); return () => hold([]); }, [key]);
}

export interface Along { turn: Turn; before: boolean; after: boolean }
/** Which one comes `by` steps on; nothing at either end. Pure. */
export const nextIn = (files: string[], file: string, by: number): string | undefined => { const at = files.indexOf(file); return at < 0 ? undefined : files[at + by]; };

export function useAlong(file: string): Along | undefined {
  const files = useSyncExternalStore((tell) => { heard.add(tell); return () => heard.delete(tell); }, () => row);
  return useMemo(() => {
    if (files.length < 2 || !files.includes(file)) return;
    return { before: !!nextIn(files, file, -1), after: !!nextIn(files, file, 1), turn: (by) => { const to = nextIn(files, file, by); if (to) swap(fileThing(to)); } };
  }, [files, file]);
}

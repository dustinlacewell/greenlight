/** The name of a card in Judge. The server and the pages both say by it that something waits for the patron, so that no two of them can differ. Pure. */
import type { Ask, Waiting } from './types.ts';

export const waitKey = (w: Pick<Waiting, 'type' | 'thing' | 'file' | 'ts'>): string =>
  (w.type === 'choice' ? `choice:${w.thing}:${w.ts}` : w.type === 'showing' ? `showing:${w.file}:${w.ts}` : `idea:${w.thing}`);
export const askKey = (a: Pick<Ask, 'id'>): string => `question:${a.id}`;

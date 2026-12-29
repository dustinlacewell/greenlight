/** The keeper of the film's order, for a page that shows what it has. */
import { useSyncExternalStore } from 'react';
import { keeper, onKept } from './keeper.ts';

const now = () => `${keeper.version} ${keeper.said}`;
/** Drawn anew when the order or what is to be told changed. */
export function useKeeper(): typeof keeper {
  useSyncExternalStore(onKept, now, now);
  return keeper;
}

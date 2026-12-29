/** The stage of the page that is open, for each part of it. */
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Stage } from './stage.ts';

export const StageContext = createContext<Stage | undefined>(undefined);
/** Drawn anew when another thing stands there or it runs or stops; with 'run' also at each step of the time. */
export function useStage(channel: 'thing' | 'run' = 'thing'): Stage {
  const stage = useContext(StageContext)!;
  useSyncExternalStore((f) => stage.on(channel, f), () => stage.version(channel), () => 0);
  return stage;
}

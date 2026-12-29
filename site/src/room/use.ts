/** The stage of the page that is open, for each part of it; and what the page brings onto it. */
import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { Media } from '../../shared/types.ts';
import { drawnOn } from './pen.ts';
import { Stage } from './stage.ts';

export const StageContext = createContext<Stage | undefined>(undefined);
/** Drawn anew when another thing stands there or it runs or stops; with 'run' also at each step of the time. */
function useOn(stage: Stage, channel: 'thing' | 'run'): Stage {
  useSyncExternalStore((f) => stage.on(channel, f), () => stage.version(channel), () => 0);
  return stage;
}
export const useStage = (channel: 'thing' | 'run' = 'thing'): Stage => useOn(useContext(StageContext)!, channel);

/** One for as long as the page is open. */
export function useOwnStage(): Stage {
  const [stage] = useState(() => new Stage());
  useEffect(() => () => stage.leave(), [stage]);
  return useOn(stage, 'thing');
}

/** What the page wants to see comes to the screen and rests there, or stands at the second that was asked for; a still that was drawn on opens with its drawing. */
export function useStands(stage: Stage, media: Media | undefined, second: number | undefined, phone: boolean): void {
  useLayoutEffect(() => {
    if (!media) return stage.clear();
    if (stage.media?.path !== media.path) {
      if (second === undefined) stage.rest(media);
      else stage.show(media, second);
      if (media.kind === 'image' && !phone && drawnOn(media.path)) stage.draw();
    } else if (second !== undefined) stage.seek(second, false);
  }, [media?.path, second]);
  useEffect(() => { if (media) stage.renew(media); }, [stage, media]);
}

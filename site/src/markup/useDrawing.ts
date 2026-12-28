/** What a player or a picture needs for its button: open the frame it stands at, or the picture, go on with an unfinished one, take back the one just sent. */
import { box, useBox } from '../deck/box.ts';
import { useFacts } from '../deck/useFacts.ts';
import { useHere } from '../things/here.tsx';
import { open, swap, useOpened } from '../things/open.ts';
import { useUnfinished } from './drafts.ts';
import { isFrame } from './sending.ts';

/** `stop`: the film stands still, and says at which second. A picture has none. */
export function useDrawing(file: string, stop?: () => number | undefined) {
  const { steering } = useHere();
  const over = useOpened();
  const unfinished = useUnfinished(file);
  // Asked for here, so that the frame does not wait for it.
  useFacts('film', stop && file);
  useBox();
  const held = box.held();
  const at = (second?: number) => {
    const now = stop?.();
    // A film that is itself opened over a page is made anew on the way back: it is to stand at this second then.
    if (over && stop) swap({ ...over, at: now ?? second });
    open({ kind: 'frame', of: file, ...(second === undefined ? {} : { at: second }) });
  };
  return {
    begin: () => at(stop && (stop() ?? 0)),
    unfinished: unfinished && { second: unfinished.second, open: () => at(unfinished.second) },
    undo: held && isFrame(held) && 'file' in held && held.file === file ? () => void steering.undo() : undefined,
  };
}

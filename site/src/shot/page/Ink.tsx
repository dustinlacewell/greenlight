/** One draws on the picture itself: on the frame the film stands at, whole, or on the still. What is drawn goes with the words (useSend.ts). */
import { useEffect, type CSSProperties } from 'react';
import type { FilmInfo } from '../../../shared/types.ts';
import { linesOf, undone, withLine } from '../../../shared/strokes.ts';
import { useFacts } from '../../deck/useFacts.ts';
import { newId } from '../../deck/new-id.ts';
import { keepDraft, useUnfinished } from '../../markup/drafts.ts';
import { FramePicture } from '../../markup/FramePicture.tsx';
import { useFrame, type FrameState } from '../../markup/useFrame.ts';
import { usePicture } from '../../markup/usePicture.ts';
import { useStage } from './use.ts';

const WIDE = 1 / 2.39;

/** The lines, kept on the device from the first one on; Ctrl+Z takes back the last. */
function Lines({ file, second, frame, shape }: { file: string; second?: number; frame: FrameState; shape: number }) {
  const draft = useUnfinished(file);
  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== 'z' || !draft?.drawing.length || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      keepDraft({ ...draft, drawing: undone(draft.drawing) });
    };
    addEventListener('keydown', back, true);
    return () => removeEventListener('keydown', back, true);
  }, [draft]);
  return (
    <div className="sp-ink" style={{ '--shape': shape } as CSSProperties}>
      <FramePicture frame={frame} shape={shape} turned={false} lines={linesOf(draft?.drawing ?? [])}
        onLine={(line) => keepDraft({ id: newId(), file, words: '', ...draft, shape, second, drawing: withLine(draft?.drawing ?? [], line) })} />
    </div>
  );
}

function OnFilm() {
  const { media, held = 0 } = useStage();
  const info = useFacts<FilmInfo>('film', media!.path);
  return <Lines file={media!.path} second={held} frame={useFrame(media!.path, media!.mtime, held, info)} shape={info?.width ? info.height / info.width : WIDE} />;
}
function OnStill() {
  const { path, mtime } = useStage().media!;
  const { frame, shape = WIDE } = usePicture(path, mtime, true);
  return <Lines file={path} frame={frame} shape={shape} />;
}
export const Ink = () => (useStage().isFilm ? <OnFilm /> : <OnStill />);

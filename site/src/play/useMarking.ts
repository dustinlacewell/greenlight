/** The four marks on the film in front, while it runs: written like any verdict, no words asked. */
import type { Grade, State } from '../../shared/types.ts';
import { box, UNDO_MS } from '../deck/box.ts';
import type { Clip } from '../film/reel.ts';
import { useAnswering } from '../shot/phone/tapped.ts';

export function useMarking(film: State, clip: Clip) {
  const answering = useAnswering(film, clip.shot, clip.domain);
  return {
    grade: answering.grade(clip.media),
    /** A second tap soon after takes a slip back: the same mark takes it off, another takes its place. */
    mark(grade: Grade) {
      const held = box.held();
      const again = held?.kind === 'verdict' && held.file === clip.media.path;
      if (again) answering.undo();
      if (again && held.grade === grade) return;
      answering.judge(clip.media, grade);
      const id = box.held()?.id;
      setTimeout(() => box.release(id), UNDO_MS);
    },
  };
}

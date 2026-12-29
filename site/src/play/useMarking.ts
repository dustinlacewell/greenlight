/** The four marks on the film in front, while it runs: written like any verdict, no words asked. */
import { joinWords } from '../../shared/drawn.ts';
import type { Grade, Reply, State } from '../../shared/types.ts';
import { answered, box, newId, UNDO_MS, useBox } from '../deck/box.ts';
import { keep, kept } from '../deck/kept.ts';
import { asideKey } from '../deck/Words.tsx';
import { giveMark, takeMark, wornBy } from '../deck/worn.ts';
import type { Clip } from '../film/reel.ts';
import { giveBack, takeWith } from '../markup/withCard.ts';
import { givePictures } from '../pictures/lists.ts';
import { base } from '../ui/format.ts';

/** The answer goes the way of Judge: it is in the box at the tap, and Undo takes it back. */
function give(film: State, { shot, media, domain }: Clip, grade: Grade): void {
  const waits = film.waiting.find((w) => w.type === 'showing' && w.file === media.path);
  const card = waits ? `showing:${waits.file}:${waits.ts}` : `shot:${media.path}`;
  giveMark(media.path, shot.id, grade);
  // A drawing on the picture goes with its mark; the words typed beside it wait where words about this shot are written.
  const { words, drawn, pictures } = takeWith(media.path, '');
  givePictures(asideKey(shot.name), pictures);
  if (words) keep(asideKey(shot.name), joinWords(words, kept(asideKey(shot.name), '')));
  box.hold({ id: newId(), at: Date.now(), card, words: '', drawn, kind: 'verdict', file: media.path, grade, place: domain, thing: shot.id, title: `${shot.name}: ${base(media.path)}` } as Reply);
  if (waits) answered.add(card);
}
function takeBack(): void {
  const was = box.undo();
  if (!was) return;
  giveBack(was);
  answered.delete(was.card);
  if (was.kind === 'verdict') takeMark(was.file);
}

export function useMarking(film: State, clip: Clip) {
  useBox();
  return {
    grade: wornBy(clip.media),
    /** A second tap soon after takes a slip back: the same mark takes it off, another takes its place. */
    mark(grade: Grade) {
      const held = box.held();
      const again = held?.kind === 'verdict' && held.file === clip.media.path;
      if (again) takeBack();
      if (again && held.grade === grade) return;
      give(film, clip, grade);
      const id = box.held()?.id;
      setTimeout(() => box.release(id), UNDO_MS);
    },
  };
}

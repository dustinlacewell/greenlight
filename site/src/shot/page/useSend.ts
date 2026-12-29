/** What lies in the box of a shot: the mark, the words, the pictures and the drawing; and the way out of it. Which of them go together is decided in say.ts. */
import type { FilmInfo, Media, State } from '../../../shared/types.ts';
import { post } from '../../api.ts';
import { useKept } from '../../deck/kept.ts';
import { useFacts } from '../../deck/useFacts.ts';
import { giveMark, takeMark, wornBy } from '../../deck/worn.ts';
import { useQueue } from '../../desk/judge/JudgePage.tsx';
import { usePicked } from '../../desk/judge/picked.ts';
import { sendAnswer } from '../../desk/judge/sending.ts';
import { subjectOfFile } from '../../desk/judge/subject.ts';
import type { Index } from '../../film-index.ts';
import { draftAt, draftOn, dropDraft, useUnfinished } from '../../markup/drafts.ts';
import { sendFrame } from '../../markup/sending.ts';
import { sendDrawnNote, takeWith } from '../../markup/withCard.ts';
import { linesOf } from '../../../shared/strokes.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import type { Steering } from '../../steering.ts';
import { length } from '../../ui/format.ts';
import { lettersOf, pressed, ready, type Given } from './say.ts';
import type { Stage } from './stage.ts';

export function useSend({ film, index, shot, media, stage, steering, onSent }: { film: State; index: Index; shot: string; media: Media; stage: Stage; steering: Steering; onSent: () => void }) {
  const { path: file, kind } = media;
  const subject = subjectOfFile(file, index);
  const [words, setWords, sent] = useKept(`shot:${shot}`);
  const pics = usePictures(`shot:${shot}`);
  const worn = wornBy(media);
  const [tapped, setTapped, forget] = usePicked(file, worn);
  const info = useFacts<FilmInfo>('film', kind === 'video' ? file : undefined);
  const card = useQueue(film, index).find((c) => 'file' in c && c.file === file)?.key;
  const draft = useUnfinished(file);
  const drawn = stage.drawing && !!draft && linesOf(draft.drawing).length > 0;
  const given: Given = { film: kind === 'video', grade: tapped && tapped !== worn ? tapped : undefined, words: !!words.trim() || pics.any, drawn, second: stage.held, waits: !!card };

  const answer = (whole: boolean) => {
    const { grade, second } = given;
    const said = whole ? takeWith(kind === 'image' ? file : undefined, words.trim(), pics.take()) : { words: '' };
    if (grade) giveMark(file, shot, grade);
    sendAnswer({ card: card ?? subject.card, title: subject.verdictTitle, ...said, kind: 'verdict', file, grade, second: grade ? undefined : second, place: subject.place, thing: shot }, steering, () => {
      if (whole) { setWords(said.words); pics.give(said.pictures); }
      if (grade) { takeMark(file); setTapped(grade); }
    });
    if (whole) sent(words);
    forget();
  };
  const frame = () => {
    if (kind === 'video') { sendFrame({ ...draft!, second: stage.held ?? 0, words: words.trim(), pictures: pics.take() }, shot, info, steering); } else sendDrawnNote(file, words.trim(), shot, steering, pics.take());
    sent(words);
  };
  /** Straight to the server: the words stay in the box until it has them. */
  const note = async () => {
    const [text, pictures, second] = [words, pics.ids, stage.held];
    try {
      await post('note', { id: shot, words: text.trim(), pictures, file, second, named: true });
      sent(text);
      pics.sent(pictures);
      steering.say(second === undefined ? 'Sent.' : `Sent, at ${length(Math.floor(second))}.`);
    } catch (e) {
      steering.say(`${(e as Error).message}. Your words are still here.`);
      return false;
    }
  };
  const send = async () => {
    if (!ready(given) || pics.busy) return;
    for (const letter of lettersOf(given)) {
      if (letter === 'mark') answer(false);
      else if (letter === 'answer') answer(true);
      else if (letter === 'frame') frame();
      else if (await note() === false) return;
    }
    stage.letGo();
    onSent();
  };
  return {
    words, setWords, pics, send, ready: ready(given) && !pics.busy,
    shown: tapped ?? worn,
    pick: (key: NonNullable<typeof worn>) => setTapped(pressed(tapped, worn, key)),
    /** The pen is put down: what was drawn goes away with it. */
    putDown: () => putAway(stage),
    /** It goes on where a drawing was begun. */
    takePen: () => { if (draft?.second !== undefined) stage.seek(draft.second, false); stage.draw(); },
  };
}
export const drawnOn = (file: string): boolean => !!draftOn(file);
/** The second is let go, and what was drawn on it goes with it. */
export function putAway(stage: Stage): void {
  const draft = stage.drawing && stage.media ? draftAt(stage.media.path, stage.held) ?? draftOn(stage.media.path) : undefined;
  if (draft) dropDraft(draft.id);
  stage.letGo();
}

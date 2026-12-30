/** What lies in the box of one film, picture or sound: the mark, the words, the pictures and the drawing; and the way out of it. Which of them go together is decided in say.ts. */
import type { FilmInfo, State } from '../../shared/types.ts';
import { post } from '../api.ts';
import { useKept } from '../deck/kept.ts';
import { useFacts } from '../deck/useFacts.ts';
import { giveMark, takeMark, wornBy } from '../deck/worn.ts';
import { useQueue } from '../desk/judge/useQueue.ts';
import { usePicked } from '../desk/judge/picked.ts';
import { sendAnswer } from '../desk/judge/sending.ts';
import type { Subject } from '../desk/judge/subject.ts';
import type { Index } from '../film-index.ts';
import { draftOn, useUnfinished } from '../markup/drafts.ts';
import { sendFrame } from '../markup/sending.ts';
import { sendDrawnNote, takeWith } from '../markup/withCard.ts';
import { linesOf } from '../../shared/strokes.ts';
import { usePictures } from '../pictures/usePictures.ts';
import type { Steering } from '../steering.ts';
import { length } from '../ui/format.ts';
import { lettersOf, pressed, ready, type Given } from './say.ts';
import type { Stage } from './stage.ts';

interface Asked {
  film: State;
  index: Index;
  /** the words are kept under this name until they are sent */
  box: string;
  subject: Subject;
  stage: Stage;
  steering: Steering;
  /** `answered`: it wears a mark now, or waits no longer */
  onSent: (answered: boolean) => void;
  /** the point of the picture the words are on */
  point?: { x: number; y: number };
}

export function useSend({ film, index, box, subject, stage, steering, onSent, point }: Asked) {
  const { media, thing } = subject;
  const { path: file, kind } = media;
  const [words, setWords, sent] = useKept(box);
  const pics = usePictures(box);
  const worn = wornBy(media);
  const [tapped, setTapped, forget] = usePicked(file, worn);
  const info = useFacts<FilmInfo>('film', kind === 'video' ? file : undefined);
  const card = useQueue(film, index).find((c) => 'file' in c && c.file === file)?.key;
  const draft = useUnfinished(file);
  // What was drawn on a screen of its own and not sent from there goes with the words, unless they are on a point.
  const drawn = stage.pen === 'sheet' ? kind === 'image' && !point && !!draftOn(file) : stage.drawing && !!draft && linesOf(draft.drawing).length > 0;
  const given: Given = { film: kind === 'video', grade: tapped && tapped !== worn ? tapped : undefined, words: !!words.trim() || pics.any, drawn, second: stage.held, point: !!point, waits: !!card };

  const answer = (whole: boolean) => {
    const { grade, second } = given;
    const said = whole ? takeWith(kind === 'image' ? file : undefined, words.trim(), pics.take()) : { words: '' };
    if (grade) giveMark(file, thing, grade);
    sendAnswer({ card: card ?? subject.card, title: subject.verdictTitle, ...said, kind: 'verdict', file, grade, second: grade ? undefined : second, place: subject.place, thing }, steering, () => {
      if (whole) { setWords(said.words); pics.give(said.pictures); }
      if (grade) { takeMark(file); setTapped(grade); }
    });
    if (whole) sent(words);
    forget();
  };
  const frame = () => {
    if (kind === 'video') { sendFrame({ ...draft!, second: stage.held ?? 0, words: words.trim(), pictures: pics.take() }, thing, info, steering); } else sendDrawnNote(file, words.trim(), thing, steering, pics.take());
    sent(words);
  };
  /** Straight to the server: the words stay in the box until it has them. */
  const note = async () => {
    const [text, pictures, second] = [words, pics.ids, stage.held];
    try {
      await post('note', { id: thing, words: text.trim(), pictures, file, second, x: point?.x, y: point?.y, named: true });
      sent(text);
      pics.sent(pictures);
      steering.say(second === undefined ? 'Sent.' : `Sent, at ${length(Math.floor(second))}.`);
    } catch (e) {
      steering.fail(`${(e as Error).message}. Your words are still here.`);
      return false;
    }
  };
  const send = async () => {
    if (!ready(given) || pics.busy) return;
    const letters = lettersOf(given);
    for (const letter of letters) {
      if (letter === 'mark') answer(false);
      else if (letter === 'answer') answer(true);
      else if (letter === 'frame') frame();
      else if (await note() === false) return;
    }
    stage.letGo();
    onSent(letters.some((l) => l === 'mark' || l === 'answer'));
  };
  return {
    words, setWords, pics, send, ready: ready(given) && !pics.busy,
    shown: tapped ?? worn,
    pick: (key: NonNullable<typeof worn>) => setTapped(pressed(tapped, worn, key)),
  };
}

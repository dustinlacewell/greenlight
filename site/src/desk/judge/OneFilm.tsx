/** One film or picture as large as the room allows, and the bar under it. */
import { useState } from 'react';
import type { Grade, State } from '../../../shared/types.ts';
import { post } from '../../api.ts';
import { GRADES } from '../../deck/Grades.tsx';
import { useKept } from '../../deck/kept.ts';
import { giveMark, takeMark, wornBy } from '../../deck/worn.ts';
import type { Mark } from '../../film/FilmView.tsx';
import { sendDrawnNote, takeWith, useDrawnOn } from '../../markup/withCard.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import { titleAt } from '../../shot/at.ts';
import { Player } from '../../shot/Player.tsx';
import type { Steering } from '../../steering.ts';
import { length } from '../../ui/format.ts';
import { plain } from '../../ui/words.ts';
import { AnswerBar } from './AnswerBar.tsx';
import { markAnswers } from './answers.ts';
import { usePicked } from './picked.ts';
import { sendAnswer } from './sending.ts';
import type { Subject } from './subject.ts';

interface Props { film: State; subject: Subject; steering: Steering; onSent: () => void }

/**
 * The one bar of a single thing: a mark, words, or both. Words alone are a full answer and never a mark: where the file
 * waits they answer it, else they are a note on it.
 */
export function FilmBar({ subject, mark, steering, onSent, onTimed }: Omit<Props, 'film'> & { mark?: Mark; onTimed?: () => void }) {
  const { media, file, thing } = subject;
  const [words, setWords, sent] = useKept(`verdict:${file}`);
  const pics = usePictures(`verdict:${file}`);
  const worn = wornBy(media);
  // The mark they pressed stands here until it is sent, also after leaving the page. A newer mark on the film ends it.
  const [tapped, setTapped, forget] = usePicked(file, worn);
  const shown = tapped === undefined ? worn : tapped ?? undefined;
  // A drawing on this picture that is not sent yet goes with the words and the mark.
  const drawn = useDrawnOn([file]) > 0;
  const picked = tapped && (tapped !== worn || !!words.trim() || drawn || pics.any) ? tapped : undefined;
  const waits = !subject.card.startsWith('again:');
  const send = async (whole: string) => {
    const typed = whole.trim();
    const stopped = mark?.file === file ? mark.second : document.querySelector<HTMLVideoElement>('.stage video')?.currentTime;
    const second = stopped && stopped > 0.4 ? stopped : undefined;
    if (picked || ((typed || drawn || pics.any) && waits)) {
      const { words: said, drawn: drawings, pictures } = takeWith(file, typed, pics.take());
      sendAnswer({ card: subject.card, title: titleAt(subject.verdictTitle, mark, file), words: said, pictures, drawn: drawings, kind: 'verdict', file, grade: picked,
        second: picked ? undefined : second, place: subject.place, thing }, steering, () => { setWords(said); pics.give(pictures); if (picked) takeMark(file); setTapped(picked); });
      sent(whole);
      forget();
      if (picked) giveMark(file, thing, picked);
      if (mark?.typed) onTimed?.();
      onSent();
      return;
    }
    if (drawn) {
      sendDrawnNote(file, typed, thing, steering, pics.take());
      return sent(whole);
    }
    try {
      await post('note', { id: thing, words: typed, pictures: pics.ids, file, second, named: true });
      sent(whole);
      pics.sent(pics.ids);
      steering.say(second === undefined ? 'Sent in your words.' : `Sent in your words, at ${length(Math.floor(second))}.`);
    } catch (e) {
      steering.say((e as Error).message);
    }
  };
  return (
    <AnswerBar label="Your mark" answers={markAnswers()} picked={shown} onPick={(key) => setTapped(shown === key ? null : (key as Grade))}
      words={words} pics={pics} onWords={setWords} ready={!!words.trim() || !!picked || drawn}
      placeholder={picked ? 'Add words if you like, then press Send' : undefined} send={picked ? `Send ${gradeName(picked)}` : 'Send'} onSend={(w) => void send(w)} />
  );
}

export const gradeName = (grade: Grade) => GRADES.find((g) => g[0] === grade)![1];

export function OneFilm({ film, subject, steering, onSent }: Props) {
  const [mark, setMark] = useState<Mark>();
  const { media, file, name, scene, note } = subject;
  return (
    <div className="judging">
      <p className="subject">
        <b>{scene && scene !== name ? `${scene} · ${name}` : name}</b>
        {note && <span title={plain(note)}>{plain(note)}</span>}
      </p>
      <div className="fit-stage">
        <Player media={media} notes={film.entries.filter((e) => e.note?.file === file)} mark={mark} onMark={setMark} />
      </div>
      <FilmBar subject={subject} mark={mark} steering={steering} onSent={onSent} onTimed={() => setMark(undefined)} />
    </div>
  );
}

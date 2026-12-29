/**
 * Under the thumb: a field that opens the keyboard only when touched, and the four verdicts (or "Make it" for a shot
 * that is not made yet). After a tap: the ready reasons of Judge.
 */
import { useRef, useState, type ReactNode } from 'react';
import type { Green, Media } from '../../../shared/types.ts';
import { post } from '../../api.ts';
import { Grades } from '../../deck/Grades.tsx';
import { Icon } from '../../deck/icons.tsx';
import { keep, kept, settled, useKept } from '../../deck/kept.ts';
import { Words } from '../../deck/Words.tsx';
import { sendDrawnNote } from '../../markup/withCard.ts';
import { PictureField } from '../../pictures/PictureField.tsx';
import { usePictures } from '../../pictures/usePictures.ts';
import { length } from '../../ui/format.ts';
import type { Steering } from '../../steering.ts';
import { GREEN_WORDS } from '../../ui/green.ts';
import { WrittenTo } from '../../things/WrittenTo.tsx';
import { Link } from '../../ui/Link.tsx';
import type { useAnswering } from './tapped.ts';

interface Props {
  shot: string;
  media?: Media;
  /** set for a shot that waits for a green light and has nothing shown to judge */
  light?: { given?: Green };
  answering: ReturnType<typeof useAnswering>;
  /** something of this shot waits for their word: words alone answer it */
  asked: boolean;
  /** stops the film and tells its second */
  stop: () => number | undefined;
  steering: Steering;
}

export function Foot({ shot, media, light, answering, asked, stop, steering }: Props) {
  const [words, setWords, sent] = useKept(`shot:${shot}`);
  const pics = usePictures(`shot:${shot}`);
  const some = !!words.trim() || pics.any;
  /** the second their words are about, of the film they began them on */
  const [at, setSecond] = useState<{ file: string; second: number } | undefined>(() => kept(`at:${shot}`, undefined));
  const setAt = (to?: { file: string; second: number }) => {
    keep(`at:${shot}`, to);
    setSecond(to);
  };
  const { say } = steering;
  const second = at && at.file === media?.path ? at.second : undefined;
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const after = useRef<HTMLTextAreaElement>(null);
  const { given, undoable } = answering;

  async function send() {
    if (!some || busy || pics.busy) return;
    setBusy(true);
    try {
      const whole = await settled(field.current);
      if (asked) {
        answering.words(whole.trim(), media, second, pics.take());
        sent(whole);
        setAt(undefined);
        setBusy(false);
        return;
      }
      if (media && sendDrawnNote(media.path, whole, shot, steering, pics.ids)) {
        sent(whole);
        pics.take();
        setBusy(false);
        return;
      }
      await post('note', { id: shot, words: whole, pictures: pics.ids, ...(media ? { file: media.path, second, named: true } : {}) });
      sent(whole);
      pics.sent(pics.ids);
      setAt(undefined);
      say(second === undefined ? 'Written.' : `Written, at ${length(Math.floor(second))}.`);
    } catch (e) {
      say(`${(e as Error).message}. Your words are still here.`);
    }
    setBusy(false);
  }
  const focus = () => {
    setWriting(true);
    if (words) return;
    const now = media?.kind === 'video' ? stop() : undefined;
    setAt(media && now && now > 0.4 ? { file: media.path, second: now } : undefined);
  };

  if (given) return <footer className="foot"><Words key={given.id} given={given} field={after} onDone={answering.done} onUndo={answering.undo} /></footer>;
  const writingNow = writing || !!words || pics.any || pics.busy;
  let answers: ReactNode = null;
  if (light) {
    answers = (
      <div className="answers three" role="group" aria-label="Make it or not">
        {(['yes', 'later', 'no'] as const).map((v) => (
          <button key={v} className={light.given === v ? 'btn on' : 'btn'} onClick={() => answering.light(v)}>
            <Icon name={v === 'yes' ? 'check' : v === 'no' ? 'no' : 'today'} size={26} /><span>{GREEN_WORDS[v]}</span>
          </button>
        ))}
      </div>
    );
  } else if (media) {
    answers = <Grades on={answering.grade(media)} onGrade={(g) => answering.judge(media, g)} />;
  }
  return (
    <footer className={writingNow ? 'foot writing' : 'foot'}>
      {undoable && <div className="took"><span>{undoable.said}.</span><button onClick={() => { const was = answering.undo(); if (was?.words) setWords(was.words); pics.give(was?.pictures); }}>Undo</button></div>}
      {writingNow && <WrittenTo thing={shot} file={media?.path} />}
      <div className="say">
        <Link to={`/words/showed?to=${shot}`} className="clip" aria-label="Show us something for this shot">+</Link>
        <div className="field">
          {second !== undefined && writingNow && (
            <button className="at" onPointerDown={(e) => e.preventDefault()} onClick={() => setAt(undefined)} aria-label="Not about this second">
              at {length(Math.floor(second))} ×
            </button>
          )}
          <PictureField pics={pics}><textarea ref={field} data-kept rows={1} value={words} placeholder={asked ? 'Or say it your way' : 'Say something'} aria-label="Your words" onFocus={focus} onBlur={() => setWriting(false)}
            onChange={(e) => setWords(e.target.value)} /></PictureField>
        </div>
        {some && <button className="send" aria-label="Send" disabled={busy || pics.busy} onPointerDown={(e) => e.preventDefault()} onClick={() => void send()}>↑</button>}
      </div>
      {!writingNow && answers}
    </footer>
  );
}

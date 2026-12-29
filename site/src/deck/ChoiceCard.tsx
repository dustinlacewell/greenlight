/**
 * A card of options of one shot. The film fills the top; swipe between the options, or tap a small still. The four
 * marks under the thumb are for the one in front: a tap marks it and the card goes on to the next one without a mark.
 * "Done" sends the card away, with every mark or with some; one left alone is not judged.
 */
import { useEffect, useRef, useState } from 'react';
import type { Grade } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { MarkPicture } from '../markup/MarkFrame.tsx';
import { useDrawnOn } from '../markup/withCard.ts';
import { Earlier } from '../things/Earlier.tsx';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { plain } from '../ui/words.ts';
import type { Card } from './cards.ts';
import { useDraft } from './drafts.ts';
import { settled } from './kept.ts';
import { optionWords } from './naming.ts';
import { usePlaying } from './Film.tsx';
import { Grades, keepField } from './Grades.tsx';
import { answerOf, countLine, nextBare, tapped, worn } from './marks.ts';
import { MarkTiles } from './MarkTiles.tsx';
import { Moments } from './Moments.tsx';
import { sayKey } from './OwnWords.tsx';
import { Name } from './Name.tsx';
import { Screen } from './Screen.tsx';
import { useGlide } from './useGlide.ts';
import { useRoom } from './useRoom.ts';

interface Props {
  card: Extract<Card, { type: 'choice' }>;
  onDone: (answer: ReturnType<typeof answerOf>, words: string) => void;
}

export function ChoiceCard({ card, onDone }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const size = useRoom(room);
  const { screen, second, play, stop } = usePlaying(card.options[0]?.media.kind === 'video');
  const pics = usePictures(sayKey(card.key));
  const playing = second !== undefined;
  const { draft, set } = useDraft(card.key);
  /** the keyboard is up: the film is small, so that the word and "Done" stand above it */
  const [typing, setTyping] = useState(false);
  const { track, at, setAt, show, later, hold, scrolled, grabbed } = useGlide(card.options.length, `${playing}${typing}`);
  const option = card.options[at] ?? card.options[0];
  const wears = worn(card.options, draft.marks);
  const some = wears.some(Boolean);
  const drawn = useDrawnOn(card.options.map((o) => o.media.path)) > 0;
  // The option in front has its first picture: now its player may be got ready.
  const [come, setCome] = useState('');
  // The pictures of the option in front come first; the others follow, so that a phone on a slow line sees one soon.
  const [all, setAll] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAll(true), 1500);
    return () => clearTimeout(t);
  }, []);

  const look = (i: number) => {
    stop();
    show(i);
  };
  function mark(grade: Grade) {
    const marks = tapped(draft.marks, option.n, grade);
    set({ marks, words: draft.words });
    const taken = !marks[option.n];
    const next = taken ? undefined : nextBare(worn(card.options, marks), at);
    if (next === undefined) return hold();
    stop();
    later(next);
  }
  const word = useRef<HTMLTextAreaElement>(null);
  const going = useRef(false);
  const done = async () => {
    if (going.current || pics.busy) return;
    going.current = true;
    const words = await settled(word.current);
    set({ marks: draft.marks, words, sent: true });
    onDone(answerOf(card.options, draft.marks), words.trim());
  };

  return (
    <>
      <div className={`room${playing ? ' playing' : ''}${typing ? ' small' : ''}`} ref={room}>
        {!playing && (
          <div className="track" data-sideways ref={track} onScroll={scrolled} onPointerDown={grabbed}>
            {card.options.map((o, i) => (
              <div key={o.n} className="option-page">
                {Math.abs(i - at) > (all ? 1 : 0) ? null : o.media.kind === 'video'
                  ? <Moments media={o.media} room={size} onPlay={(s, from) => { hold(); setAt(i); play(s, from); }} onFirst={() => setCome(o.media.path)} beside={i !== at} />
                  : <div className="whole"><img src={thumbUrl(o.media.path, o.media.mtime, 780)} alt={`Option ${o.n}`} /></div>}
              </div>
            ))}
          </div>
        )}
        {option.media.kind === 'image' && <MarkPicture key={option.media.path} file={option.media.path} />}
        {option.media.kind === 'video' && (
          <Screen key={option.media.path} ref={screen} media={option.media} second={second}
            warm={come === option.media.path} wide={{ grade: wears[at], onGrade: mark, stays: true,
              place: { label: `${at + 1} of ${card.options.length}`, onNext: () => look((at + 1) % card.options.length) } }} />
        )}
      </div>
      <MarkTiles options={card.options} wears={wears} at={at} onShow={(i) => { setTyping(false); look(i); }} />
      <Name title={option.name || card.title} kicker={option.name ? card.title : `Option ${option.n}`} words={plain(optionWords(option.note))}>
        <Earlier thing={card.thing} />
      </Name>
      <div className="on-all">
        <PictureField pics={pics}><textarea ref={word} data-kept rows={1} value={draft.words} placeholder="Or say it your way" aria-label={`Or say it your way, on all ${card.options.length}`}
          enterKeyHint="done" onFocus={() => { hold(); stop(); setTyping(true); }} onBlur={() => setTyping(false)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          onChange={(e) => set({ marks: draft.marks, words: e.target.value })} /></PictureField>
      </div>
      <div className="finish">
        {some || drawn || pics.any || draft.words.trim() ? (
          // The keyboard must not fall before the tap is taken: then the button would move from under the thumb.
          <button className={`btn done${wears.every(Boolean) ? ' deed' : ''}`} onPointerDown={keepField} onClick={() => void done()}>
            {some ? <><span>Done</span><small>{countLine(wears)}</small></> : <span>Send</span>}
          </button>
        ) : <p>Tap a mark for this one.</p>}
      </div>
      <Grades on={wears[at]} onGrade={mark} label={`Verdict on option ${option.n}`} />
    </>
  );
}

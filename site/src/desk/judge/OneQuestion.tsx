/** A question of the crew with two answers. Theirs to pick; ours is marked. */
import { useState } from 'react';
import type { State } from '../../../shared/types.ts';
import type { Card } from '../../deck/cards.ts';
import { useKept } from '../../deck/kept.ts';
import { takeWith, useDrawnOn } from '../../markup/withCard.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import { Player } from '../../shot/Player.tsx';
import type { Steering } from '../../steering.ts';
import { AnswerBar } from './AnswerBar.tsx';
import { sendAnswer } from './sending.ts';

interface Props { film: State; card: Extract<Card, { type: 'question' }>; steering: Steering; onSent: () => void }

export function OneQuestion({ film, card, steering, onSent }: Props) {
  const [words, setWords, sent] = useKept(`question:${card.id}`);
  const pics = usePictures(`question:${card.id}`);
  const [picked, setPicked] = useState<1 | 2>();
  const media = card.media;
  const drawn = useDrawnOn(media ? [media.path] : []) > 0;
  return (
    <div className="judging">
      <p className="subject"><b>{card.scene ?? 'The whole film'}</b></p>
      <div className={`fit-stage asking${media ? '' : ' bare'}`}>
        {media && <Player media={media} notes={[]} onMark={() => {}} />}
      </div>
      <p className="question-asked">{card.title}</p>
      <AnswerBar label="Your answer" answers={card.answers.map((a, i) => ({
        key: `${i + 1}`, label: a.text, icon: 'check' as const, title: a.more ?? a.text,
        sub: [card.ours === i + 1 ? 'Our pick' : '', a.more ?? ''].filter(Boolean).join(' · ') || undefined,
      }))} picked={picked ? `${picked}` : undefined} onPick={(key) => setPicked(picked === +key ? undefined : (+key as 1 | 2))}
        words={words} pics={pics} onWords={setWords} ready={!!picked || !!words.trim() || drawn} send="Send"
        onSend={(w) => {
          const { words: said, drawn: drawings, pictures } = takeWith(media?.path, w.trim(), pics.take());
          sendAnswer({ card: card.key, title: card.title, words: said, pictures, drawn: drawings, kind: 'question', question: card.id, choice: picked }, steering,
            () => { setWords(said); pics.give(pictures); setPicked(picked); });
          sent(w);
          onSent();
        }} />
    </div>
  );
}

/** A shot that is only an idea so far: make it, not yet, or no. */
import { useState } from 'react';
import type { Green } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import type { Card } from '../../deck/cards.ts';
import type { IconName } from '../../deck/icons.tsx';
import { useKept } from '../../deck/kept.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import type { Steering } from '../../steering.ts';
import { GREEN_WORDS } from '../../ui/green.ts';
import { AnswerBar } from './AnswerBar.tsx';
import { sendAnswer } from './sending.ts';

interface Props { card: Extract<Card, { type: 'idea' }>; steering: Steering; onSent: () => void }

const LIGHTS: [Green, IconName, string][] = [['yes', 'check', 'The crew makes it'], ['later', 'today', 'Keep it for later'], ['no', 'no', 'Do not make it']];

export function OneIdea({ card, steering, onSent }: Props) {
  const [words, setWords, sent] = useKept(`idea:${card.thing}`);
  const pics = usePictures(`idea:${card.thing}`);
  const [picked, setPicked] = useState<Green>();
  return (
    <div className="judging">
      <p className="subject"><b>{card.scene ? `${card.scene} · ${card.title}` : card.title}</b><span>An idea, not made yet.</span></p>
      <div className="fit-stage idea-stage">
        {card.media && <img src={thumbUrl(card.media.path, card.media.mtime, 1280)} alt="" />}
        <p className="idea-words">{card.text || card.title}</p>
      </div>
      <AnswerBar label="Make it?" answers={LIGHTS.map(([key, icon, title]) => ({ key, label: GREEN_WORDS[key], icon, title }))} picked={picked}
        onPick={(key) => setPicked(picked === key ? undefined : (key as Green))} words={words} pics={pics} onWords={setWords} ready={!!picked || !!words.trim()} send="Send"
        onSend={(w) => {
          const pictures = pics.take();
          sendAnswer({ card: card.key, title: card.title, words: w.trim(), pictures, kind: 'green', shot: card.thing, value: picked }, steering,
            () => { setWords(w); pics.give(pictures); setPicked(picked); });
          sent(w);
          onSent();
        }} />
    </div>
  );
}

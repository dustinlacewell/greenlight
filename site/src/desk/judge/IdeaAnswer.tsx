/** The answer to a shot that is only an idea so far: make it, not yet, or no. */
import type { ReactNode } from 'react';
import type { Green } from '../../../../core/formats/timeline.ts';
import type { Card } from '../../deck/cards.ts';
import { useKept } from '../../deck/kept.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import type { Answer } from '../../room/Marks.tsx';
import { Say } from '../../room/Say.tsx';
import type { Steering } from '../../steering.ts';
import { GREEN_WORDS } from '../../../shared/green.ts';
import { sendAnswer } from './sending.ts';

const LIGHTS: Answer[] = [{ key: 'yes', label: GREEN_WORDS.yes, icon: 'check', title: 'The crew makes it' }, { key: 'later', label: GREEN_WORDS.later, icon: 'today', title: 'Keep it for later' },
  { key: 'no', label: GREEN_WORDS.no, icon: 'no', title: 'Do not make it' }];

interface Props { card: Extract<Card, { type: 'idea' }>; steering: Steering; phone: boolean; onSent: (answered: boolean) => void; children: ReactNode }

export function IdeaAnswer({ card, steering, phone, onSent, children }: Props) {
  const [words, setWords, sent] = useKept(`idea:${card.thing}`);
  const pics = usePictures(`idea:${card.thing}`);
  const [picked, setPicked] = useKept(`pick:${card.key}`);
  const ready = (!!picked || !!words.trim() || pics.any) && !pics.busy;
  const send = () => {
    if (!ready) return;
    const pictures = pics.take();
    sendAnswer({ card: card.key, title: card.title, words: words.trim(), pictures, kind: 'green', shot: card.thing, value: (picked || undefined) as Green | undefined }, steering, () => { setWords(words); setPicked(picked); pics.give(pictures); });
    sent(words);
    setPicked('');
    onSent(true);
  };
  return (
    <Say answers={LIGHTS} label="Make it?" picked={picked} onPick={(key) => setPicked(picked === key ? '' : key)} words={words} onWords={setWords} pics={pics} ready={ready} onSend={send} phone={phone}>
      {children}
    </Say>
  );
}

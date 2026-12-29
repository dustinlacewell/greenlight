/** The answer to a question of the crew: one of its two, or words. */
import type { ReactNode } from 'react';
import type { Card } from '../../deck/cards.ts';
import { useKept } from '../../deck/kept.ts';
import { sendFrames } from '../../markup/sending.ts';
import { takeWith, useDrawnOn, useFramesOn } from '../../markup/withCard.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import type { Answer } from '../../room/Marks.tsx';
import { Say } from '../../room/Say.tsx';
import type { Steering } from '../../steering.ts';
import { sendAnswer } from './sending.ts';

type Question = Extract<Card, { type: 'question' }>;
const answersOf = ({ answers, ours }: Question): Answer[] => answers.map(({ text, more }, i) =>
  ({ key: `${i + 1}`, label: text, more: [ours === i + 1 ? 'Our pick' : '', more ?? ''].filter(Boolean).join(' · ') || undefined }));

/** Where nothing may be answered: what it asks between. */
export const BothAnswers = ({ card }: { card: Question }) => <ul className="jd-both">{answersOf(card).map(({ key, label, more }) => <li key={key}>{label}{more && <small>{more}</small>}</li>)}</ul>;

interface Props { card: Question; steering: Steering; phone: boolean; onSent: (answered: boolean) => void; children: ReactNode }

export function QuestionAnswer({ card, steering, phone, onSent, children }: Props) {
  const { media } = card;
  const files = media ? [media.path] : [];
  const [words, setWords, sent] = useKept(`question:${card.id}`);
  const pics = usePictures(`question:${card.id}`);
  const [picked, setPicked] = useKept(`pick:${card.key}`);
  const drawn = useDrawnOn(files) > 0;
  const framed = useFramesOn(files) > 0;
  const answers = !!picked || !!words.trim() || drawn || pics.any;
  const ready = (answers || framed) && !pics.busy;
  const send = () => {
    if (!ready) return;
    sendFrames(files, card.thing, steering);
    if (answers) {
      const { words: said, drawn: drawings, pictures } = takeWith(media?.path, words.trim(), pics.take());
      sendAnswer({ card: card.key, title: card.title, words: said, pictures, drawn: drawings, kind: 'question', question: card.id, choice: picked ? (+picked as 1 | 2) : undefined }, steering, () => { setWords(said); setPicked(picked); pics.give(pictures); });
      sent(words);
      setPicked('');
    }
    onSent(answers);
  };
  return (
    <Say label="Your answer" picked={picked} onPick={(key) => setPicked(picked === key ? '' : key)}
      answers={answersOf(card)}
      words={words} onWords={setWords} hint="Or say it your way" pics={pics} ready={ready} onSend={send} draws={media} phone={phone}>{children}</Say>
  );
}

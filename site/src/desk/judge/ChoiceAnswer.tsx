/** The answer to a choice: a mark on the option in front, and words on all of them. */
import type { ReactNode } from 'react';
import type { Grade } from '../../../../core/formats/verdicts.ts';
import { MARKS } from '../../room/Marks.tsx';
import { Say } from '../../room/Say.tsx';
import type { InHands } from './useChoice.ts';

interface Props { choice: InHands; phone: boolean; onSent: (answered: boolean) => void; children: ReactNode }

export function ChoiceAnswer({ choice: { options, wears, at, mark, words, setWords, pics, ready, send }, phone, onSent, children }: Props) {
  const go = () => { if (ready && !pics.busy) onSent(send()); };
  return (
    <Say answers={MARKS} label={`Your mark on option ${options[at].n}`} picked={wears[at]} onPick={(key) => mark(at, key as Grade)} words={words} onWords={setWords} hint="Say something about them" pics={pics}
      ready={ready && !pics.busy} onSend={go} draws={options[at].media} phone={phone}>{children}</Say>
  );
}

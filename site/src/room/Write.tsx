/** The four marks and the box for one film, picture or sound. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { State } from '../../shared/types.ts';
import type { Subject } from '../desk/judge/subject.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { MARKS } from './Marks.tsx';
import { Say } from './Say.tsx';
import { Sent } from './Sent.tsx';
import { useStage } from './use.ts';
import { useSend } from './useSend.ts';

interface Props { film: State; index: Index; box: string; subject: Subject; steering: Steering; phone: boolean; onSent: (answered: boolean) => void; /** after Undo the page stays where it is */ stay?: boolean;
  /** the button to draw stands under the file already: the box has none */
  penUnder?: boolean;
  /** the point of the picture the words are on; with `onUnpoint` it was chosen, and can be taken off */
  point?: { x: number; y: number }; onUnpoint?: () => void }

export function Write({ film, index, box, subject, steering, phone, onSent, stay, penUnder, point, onUnpoint }: Props) {
  const stage = useStage();
  const { words, setWords, pics, send, ready, shown, pick } = useSend({ film, index, box, subject, stage, steering, onSent, point });
  return (
    <Say answers={MARKS} label="Your mark" picked={shown} onPick={(key) => pick(key as Grade)} words={words} onWords={setWords} pics={pics} ready={ready} onSend={() => void send()}
      timed draws={penUnder ? undefined : subject.media} onUnpoint={onUnpoint} phone={phone}>
      <Sent index={index} steering={steering} stay={stay} />
    </Say>
  );
}

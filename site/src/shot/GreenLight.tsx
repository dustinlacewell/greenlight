/** Make it, not yet, or no: on a planned shot or a concept. The crew never stops for it. */
import { useState } from 'react';
import { wordsLine } from '../../../core/formats/answers.ts';
import type { Green } from '../../../core/formats/timeline.ts';
import type { Shot } from '../../shared/types.ts';
import { decide } from '../decide.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import type { Steering } from '../steering.ts';
import { GREEN_WORDS } from '../../shared/green.ts';

const WORDS = Object.entries(GREEN_WORDS) as [Green, string][];

/** `bare`: the page has a box for words already. */
export function GreenLight({ shot, steering, bare }: { shot: Shot; steering: Steering; bare?: boolean }) {
  const [words, setWords] = useState('');
  const pics = usePictures(`idea:${shot.id}`);
  const more = !!words.trim() || pics.any;
  const gone = () => { setWords(''); pics.sent(pics.ids); };
  const give = async (value: Green, label: string) => {
    const op = { op: 'green' as const, id: shot.id, value: shot.green === value && !more ? null : value };
    const done = op.value ? `${shot.name}: ${label}.` : `${shot.name}: “${label}” is taken back.`;
    if (!more) return void steering.apply(op, done);
    if (await decide({ shot: shot.id, op, line: words.trim() ? `${label}: ${words}` : label, pictures: pics.ids, done }, steering)) gone();
  };
  /** words and neither yes nor no */
  const say = async () => {
    if (!more || pics.busy) return;
    if (await decide({ shot: shot.id, line: wordsLine(words), pictures: pics.ids, done: 'Sent' }, steering)) gone();
  };
  return (
    <div className={`green${shot.green ? ' given' : ''}`}>
      <b>{shot.green ? 'You said' : 'Make it or not?'}</b>
      <div className="grades" role="group" aria-label="Green light">
        {WORDS.map(([value, label]) => (
          <button key={value} className={`w-${value}${shot.green === value ? ' on' : ''}`} onClick={() => void give(value, label)}>{label}</button>
        ))}
      </div>
      {!bare && <PictureField pics={pics}><input value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void say(); }}
        placeholder="Or say it your way" aria-label="Or say it your way" /></PictureField>}
      {!bare && <button className="own-send" disabled={!more || pics.busy} onClick={() => void say()}>Send</button>}
    </div>
  );
}

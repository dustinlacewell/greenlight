/** The most used act: a sentence and one click, right under the player. */
import { useRef, useState } from 'react';
import type { Grade } from '../../shared/types.ts';
import { post } from '../api.ts';
import { length } from '../ui/format.ts';
import { useKept } from '../deck/kept.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import type { Steering } from '../steering.ts';

const GRADES: Grade[] = ['loved', 'liked', 'mixed', 'refused'];
/** `about`: the shot, where words may also be left with no grade, at the second the film stands at. */
interface Props {
  file: string; kind: string; title: string; grade?: Grade; steering: Steering; onGiven?: () => void; about?: string; second?: number;
}

export function VerdictBar({ file, kind, title, grade, steering, onGiven, about, second }: Props) {
  const [words, setWords, sent] = useKept(`verdict:${file}`);
  const pics = usePictures(`verdict:${file}`);
  const ready = !!words.trim() || pics.any;
  const [busy, setBusy] = useState<Grade>();
  const [asked, setAsked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const give = async (g: Grade) => {
    if (!ready) { setAsked(true); input.current?.focus(); return; }
    setBusy(g);
    try {
      await post('verdict', { file, kind, grade: g, words, title, about: '', thing: about, pictures: pics.ids });
      sent(words);
      pics.sent(pics.ids);
      setAsked(false);
      onGiven?.();
      steering.say(`Written: ${g}.`);
    } catch (e) {
      steering.say((e as Error).message);
    }
    setBusy(undefined);
  };
  const note = async () => {
    if (!ready) { input.current?.focus(); return; }
    const stopped = second ?? document.querySelector<HTMLVideoElement>('.stage video')?.currentTime;
    const at = stopped && stopped > 0.4 ? stopped : undefined;
    try {
      await post('note', { id: about, words, pictures: pics.ids, file, second: at, named: true });
      sent(words);
      pics.sent(pics.ids);
      onGiven?.();
      steering.say(at === undefined ? 'Written.' : `Written, at ${length(Math.floor(at))}.`);
    } catch (e) {
      steering.say((e as Error).message);
    }
  };
  return (
    <div className={`verdict${asked && !ready ? ' asked' : ''}`}>
      <PictureField pics={pics}><input ref={input} data-kept value={words} onChange={(e) => setWords(e.target.value)} aria-label="Your words"
        placeholder={asked ? 'First a few words, then press one' : 'What do you say?'} /></PictureField>
      <div className="grades" role="group" aria-label="Verdict">
        {GRADES.map((g) => (
          <button key={g} className={`v-${g}${grade === g ? ' on' : ''}`} disabled={!!busy || pics.busy} onClick={() => void give(g)}>
            {busy === g ? '…' : g[0].toUpperCase() + g.slice(1)}
          </button>
        ))}
      </div>
      {about && (
        <button className="just-note" onClick={() => void note()}>
          Save as a note<small>Stop the film first to pin it to that moment</small>
        </button>
      )}
    </div>
  );
}

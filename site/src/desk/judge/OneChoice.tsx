/** A choice: the option in front large, all of them as a row of stills with their marks, and the bar for the one in front. */
import { useEffect } from 'react';
import type { Choice, Grade, State } from '../../../shared/types.ts';
import { OptionView } from '../../choose/OptionView.tsx';
import { useChoice } from '../../choose/useChoice.ts';
import { countLine } from '../../deck/marks.ts';
import { MarkTiles } from '../../deck/MarkTiles.tsx';
import type { Index } from '../../film-index.ts';
import type { Steering } from '../../steering.ts';
import { plain } from '../../ui/words.ts';
import { AnswerBar } from './AnswerBar.tsx';
import { markAnswers } from './answers.ts';

interface Props { film: State; index: Index; shot: string; offer: Choice; steering: Steering; onSent: () => void }

export function OneChoice({ film, index, shot, offer, steering, onSent }: Props) {
  const { scene, held, options, wears, at, setAt, sent, mark, done, words, pics, setWords, ready } = useChoice(index, shot, offer, steering);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      // On a film the arrows are its own: they go through its time.
      if (/^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (by) { e.preventDefault(); setAt((i) => (i + by + options.length) % options.length); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [options.length, setAt]);
  return (
    <div className="judging choosing">
      <p className="subject">
        <b>{scene.name === held.name ? held.name : `${scene.name} · ${held.name}`}</b>
        <span title={plain(options[at].note)}>Option {at + 1}{options[at].note ? `: ${plain(options[at].note)}` : ''}</span>
      </p>
      <div className="fit-stage">
        {options.map((o, i) => (
          <OptionView key={o.media.path} option={o} on={i === at} wears={wears[i]}
            onSelect={() => setAt(i)} onGrade={(g) => mark(i, g)} />
        ))}
      </div>
      <MarkTiles options={options} wears={wears} at={at} onShow={setAt} />
      <AnswerBar label={`Your mark on option ${at + 1}`} answers={markAnswers()} picked={wears[at]} onPick={(key) => mark(at, key as Grade)}
        words={words} pics={pics} onWords={setWords} placeholder={`Or say it your way${wears.some(Boolean) ? ` · ${countLine(wears)}` : ''}`} ready={ready && !sent}
        send={sent ? 'Sent' : 'Send'} onSend={(w) => { done(w); onSent(); }} />
    </div>
  );
}

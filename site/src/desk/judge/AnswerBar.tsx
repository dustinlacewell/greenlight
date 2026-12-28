/**
 * The one fixed bar under a thing to be judged: the answers as large buttons with their keys 1 to 4, then the words,
 * then Send. Enter sends.
 */
import { useEffect, useRef } from 'react';
import { Icon, type IconName } from '../../deck/icons.tsx';
import type { Grade } from '../../../shared/types.ts';
import { PictureField } from '../../pictures/PictureField.tsx';
import type { Pictures } from '../../pictures/usePictures.ts';
import { settled } from '../../deck/kept.ts';

export interface Answer { key: string; label: string; icon: IconName; title: string; sub?: string; /** a verdict wears its colour */ grade?: Grade }

interface Props {
  label: string;
  answers: Answer[];
  picked?: string;
  onPick: (key: string) => void;
  words: string;
  /** what goes with the words; alone it is an answer too */
  pics: Pictures;
  onWords: (words: string) => void;
  placeholder?: string;
  ready: boolean;
  /** what the button says */
  send: string;
  onSend: (words: string) => void;
}

/** Their own words are always an answer: the field stands as near and as tall as the buttons, and one word wakes Send. */
export function AnswerBar({ label, answers, picked, onPick, words, pics, onWords, placeholder = 'Or say it your way', ready: given, send, onSend }: Props) {
  const ready = (given || pics.any) && !pics.busy;
  const field = useRef<HTMLInputElement>(null);
  const go = async () => { if (ready) onSend(await settled(field.current)); };
  const now = useRef({ answers, onPick, go });
  now.current = { answers, onPick, go };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat) return;
      if (document.querySelector('.lightbox, .help, .goon')) return;
      const answer = now.current.answers[+e.key - 1];
      if (answer) { e.preventDefault(); now.current.onPick(answer.key); } else if (e.key === 'Enter' && !/^(BUTTON|A)$/.test(at.tagName)) void now.current.go();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  return (
    <form className="answer-bar" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <div className={`answer-marks n${answers.length}`} role="group" aria-label={label}>
        {answers.map((a, i) => (
          <button type="button" key={a.key} title={`${a.title} (key ${i + 1})`} aria-pressed={picked === a.key} className={`${a.grade ? `v-${a.grade}` : ''}${picked === a.key ? ' on' : ''}`}
            onClick={(e) => { e.currentTarget.blur(); onPick(a.key); }}>
            <kbd>{i + 1}</kbd>
            <Icon name={a.icon} size={18} />
            <span>{a.label}{a.sub && <small>{a.sub}</small>}</span>
          </button>
        ))}
      </div>
      <div className="answer-say">
        <PictureField pics={pics} alone><input ref={field} data-kept value={words} onChange={(e) => onWords(e.target.value)} aria-label="Your words" placeholder={placeholder} /></PictureField>
        <button className={`answer-send${ready ? ' ready' : ''}`} disabled={!ready} title="Send (Enter)">{send}<Icon name="send" size={16} /></button>
      </div>
    </form>
  );
}

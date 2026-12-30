/** Quoting a message: the button beside its words, and the quote as it stands in the reply. */
import { useRef } from 'react';
import type { Quote } from '../../shared/reply.ts';
import { Act } from '../console/Act.tsx';

/** What is marked in these words, else all of them. */
function chosenIn(words: HTMLElement): string {
  const marked = getSelection();
  const inside = marked && !marked.isCollapsed && words.contains(marked.anchorNode) && words.contains(marked.focusNode);
  return ((inside && marked.toString().trim()) || words.innerText).trim();
}

export function ReplyButton({ to, onReply }: { to: string; onReply: (quote: Quote) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  // Read as the finger comes down: the tap itself takes the mark off the words.
  const chosen = useRef('');
  const read = () => { chosen.current = chosenIn(button.current!.previousElementSibling!.querySelector<HTMLElement>('.md, .typed')!); };
  return (
    <Act ref={button} className="dt-reply" sign="reply" aria-label="Reply" title={'Reply\nSelect text first to quote only that'}
      onPointerDown={read} onClick={(e) => { if (!e.detail) read(); onReply({ to, words: chosen.current }); }} />
  );
}

export const Quoted = ({ quote, onOpen }: { quote: Quote; onOpen?: (id: string) => void }) => (
  <button type="button" className="dt-quoted" title="Go to message" disabled={!onOpen} onClick={() => onOpen?.(quote.to)}><span>{quote.words}</span></button>
);

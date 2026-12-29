/** Quoting a message: the button beside its words, and the quote as it stands in the reply. */
import { useRef } from 'react';
import type { Quote } from '../../shared/reply.ts';
import { Icon } from '../deck/icons.tsx';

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
    <button ref={button} type="button" className="reply" aria-label="Reply to this" title="Reply. Mark some of the words first to quote only those."
      onPointerDown={read} onClick={(e) => { if (!e.detail) read(); onReply({ to, words: chosen.current }); }}><Icon name="reply" size={18} /></button>
  );
}

export const Quoted = ({ quote, onOpen }: { quote: Quote; onOpen?: (id: string) => void }) => (
  <button type="button" className="quoted" title="Go to this message" disabled={!onOpen} onClick={() => onOpen?.(quote.to)}><span>{quote.words}</span></button>
);

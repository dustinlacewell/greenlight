/**
 * A small action: a sign straight on the surface, no box at rest; its name stands in the tip, or beside it as `words`.
 * The shapes are of Lucide (lucide.dev, ISC licence).
 */
import type { ComponentProps } from 'react';

const SHAPES = {
  x: 'M18 6 6 18M6 6l12 12',
  plus: 'M5 12h14M12 5v14',
  back: 'm15 18-6-6 6-6',
  pencil: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4',
  copy: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
  check: 'M20 6 9 17l-5-5',
  again: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5',
  trash: 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6',
  user: 'M17 8A5 5 0 1 1 7 8a5 5 0 0 1 10 0zM20 21a8 8 0 0 0-16 0',
} as const;
export type Shape = keyof typeof SHAPES;

export const Sign = ({ of, size = 17 }: { of: Shape; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SHAPES[of]} /></svg>
);

interface Props extends Omit<ComponentProps<'button'>, 'children'> { sign: Shape; /** what it does; in the tip, and for who hears the page */ name: string; words?: boolean }
export const IconAct = ({ sign, name, words, className = '', ...rest }: Props) => (
  <button type="button" {...rest} className={`icon-act${words ? ' has-words' : ''} ${className}`} aria-label={rest['aria-label'] ?? name} data-tip={words ? undefined : name}><Sign of={sign} />{words && <span>{name}</span>}</button>
);

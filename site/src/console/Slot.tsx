/** A slot cut into the desk, that holds what is written or shown. A field in it has no box of its own: the edge of the slot takes a soft light while the hand is in it. */
import type { ComponentProps } from 'react';

export function Slot({ children, className = '', wrong, ...rest }: ComponentProps<'div'> & { wrong?: boolean }) {
  return <div {...rest} className={`slot in-light${wrong ? ' is-wrong' : ''} ${className}`}><i className="slot-film" />{children}</div>;
}
/** One line to write in. */
export const Field = ({ wrong, className, ...rest }: ComponentProps<'input'> & { wrong?: boolean }) => <Slot className={`slot-line ${className ?? ''}`} wrong={wrong}><input {...rest} aria-invalid={wrong || undefined} /></Slot>;

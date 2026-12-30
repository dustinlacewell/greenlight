/** One of many to choose from: a drilled hole with a lamp in it. It stands in a role="radiogroup", and fills the field it is given. */
import type { ComponentProps } from 'react';

interface Props extends Omit<ComponentProps<'button'>, 'title' | 'children'> { chosen: boolean; /** chosen, and does not hold yet */ waits?: boolean; /** its name */ says: string; title?: string }
export const Dot = ({ chosen, waits, says, title, className = '', ...rest }: Props) => (
  <button type="button" role="radio" aria-checked={chosen} aria-busy={waits || undefined} aria-label={says} data-tip={title} {...rest} className={`dot ${className}`}><i /></button>
);

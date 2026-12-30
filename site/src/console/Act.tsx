/**
 * What is pressed, and lies flat: a sign, a word, or both, without a box. `filled`: words that are the answer to
 * something, on a quiet ground so that one sees where to press; "strong" is the one that is meant first. A sign has its name in aria-label and in the one tip; a word is its own name and needs no tip.
 */
import type { ComponentProps } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';

interface Props extends Omit<ComponentProps<'button'>, 'title'> {
  sign?: IconName; signSize?: number;
  /** the tip; also its name where it has no words and no `aria-label` */
  title?: string;
  /** it stays on */
  on?: boolean;
  filled?: boolean | 'strong';
  /** it breaks something off: red under the pointer */
  danger?: boolean;
  /** something is on its way */
  busy?: boolean;
}
export function Act({ sign, signSize = 17, title, on, filled, danger, busy, className = '', children, ...rest }: Props) {
  const words = children !== undefined;
  return (
    <button type="button" aria-label={words ? undefined : title} aria-pressed={on} aria-busy={busy || undefined} data-tip={title} {...rest}
      className={`act${words && !sign ? ' has-words' : ''}${filled ? ` is-filled${filled === 'strong' ? ' is-strong' : ''}` : ''}${on ? ' is-on' : ''}${danger ? ' is-danger' : ''} ${className}`}>
      {sign && <Icon name={sign} size={signSize} />}
      {children}
    </button>
  );
}

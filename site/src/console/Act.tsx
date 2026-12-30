/**
 * Something small to press that lies flat on a body, without a box: a sign, a word, or both. What a hand does that counts
 * is a Key instead. A sign has its name in aria-label and in the one tip; a word is its own name and needs no tip.
 */
import type { ComponentProps } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';

interface Props extends Omit<ComponentProps<'button'>, 'title'> {
  sign?: IconName; signSize?: number;
  /** the tip; also its name where it has no words and no `aria-label` */
  title?: string;
  /** it stays on */
  on?: boolean;
  /** it breaks something off: red under the pointer */
  danger?: boolean;
  /** something is on its way */
  busy?: boolean;
}
export function Act({ sign, signSize = 17, title, on, danger, busy, className = '', children, ...rest }: Props) {
  const words = children !== undefined;
  return (
    <button type="button" aria-label={words ? undefined : title} aria-pressed={on} aria-busy={busy || undefined} data-tip={title} {...rest}
      className={`act${words && !sign ? ' has-words' : ''}${on ? ' is-on' : ''}${danger ? ' is-danger' : ''} ${className}`}>
      {sign && <Icon name={sign} size={signSize} />}
      {children}
    </button>
  );
}

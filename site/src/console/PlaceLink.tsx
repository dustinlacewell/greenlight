/** A place of the site in its menu: a sign and its name under it, flat. The one they are at is lighter, on a quiet ground. */
import type { ComponentProps, ReactNode } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';
import { Link } from '../ui/Link.tsx';

interface Props extends Omit<ComponentProps<typeof Link>, 'children' | 'title'> { sign: IconName; at: boolean; name: string; /** what waits there */ waits?: ReactNode; title?: string }
export const PlaceLink = ({ sign, at, name, waits, title, ...rest }: Props) => (
  <Link {...rest} draggable={false} data-tip={title} className={`place-link${at ? ' is-at' : ''}`} aria-current={at ? 'page' : undefined}><Icon name={sign} size={19} /><span>{name}</span>{waits}</Link>
);

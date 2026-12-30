/** The body of the raised key: the hole in the desk, the shadow it throws, the cap that travels in it, and on it the lettering. It is only seen; what is pressed stands around it (Key). */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';

export interface Face {
  sign?: IconName;
  /** how large the sign is, in px */
  signSize?: number;
  /** something is on its way: the lamp breathes */
  busy?: boolean;
  children?: ReactNode;
}
/** A small lamp: a slit of light. */
export const Lens = ({ lit, busy }: { lit?: boolean; busy?: boolean }) => <i className={`lens${lit ? ' is-lit' : ''}${busy ? ' is-busy' : ''}`} aria-hidden="true" />;

export function Cap({ sign, signSize = 16, busy, children }: Face) {
  return (
    <span className="cap-cut">
      <span className="cap in-light">
        <i className="cap-side" /><i className="cap-film" />
        <span className="cap-face">
          {busy && <Lens lit busy />}
          {sign && <Icon name={sign} size={signSize} />}
          {children !== undefined && children !== '' && <span className="cap-words">{children}</span>}
        </span>
      </span>
    </span>
  );
}

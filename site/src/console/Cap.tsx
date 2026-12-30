/**
 * The body of a key: the hole in the desk, the shadow it throws, the cap that travels in it, and on the cap the lamp and
 * the lettering. It is only seen; what is pressed stands around it (Key, KeyLink, or a whole picture).
 */
import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';

export interface Face {
  sign?: IconName;
  /** how large the sign is, in px */
  signSize?: number;
  /** its own lamp: lit; one that burns while the key is down; or none in this key */
  lamp?: 'lit' | 'when-down';
  /** something is on its way: the lamp breathes */
  busy?: boolean;
  children?: ReactNode;
}
export const Lens = ({ lit, whenDown, busy, style }: { lit?: boolean; whenDown?: boolean; busy?: boolean; style?: CSSProperties }) => <i className={`lens${lit ? ' is-lit' : ''}${whenDown ? ' when-down' : ''}${busy ? ' is-busy' : ''}`} style={style} aria-hidden="true" />;

export function Cap({ sign, signSize = 16, lamp, busy, children }: Face) {
  return (
    <span className="cap-cut">
      <span className="cap in-light">
        <i className="cap-side" /><i className="cap-film" />
        <span className="cap-face">
          {(lamp || busy) && <Lens lit={lamp === 'lit' || busy} whenDown={lamp === 'when-down'} busy={busy} />}
          {sign && <Icon name={sign} size={signSize} />}
          {children !== undefined && children !== '' && <span className="cap-words">{children}</span>}
        </span>
      </span>
    </span>
  );
}

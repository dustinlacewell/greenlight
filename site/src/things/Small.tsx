/** The small forms every thing shares: a tile, its picture alone, a row, or a few words in a line. */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';
import { HeartOn } from '../heart/Heart.tsx';
import { OpenLink } from './OpenLink.tsx';
import type { Thing } from './thing.ts';

export type As = 'tile' | 'still' | 'row' | 'line';
/** `swaps`: inside an opened thing it takes its place. */
export interface SmallProps { as: As; says?: string; swaps?: boolean }

interface FaceProps {
  as: As;
  icon: IconName;
  name: string;
  says?: string;
  /** when, and their mark: never a sentence */
  more?: ReactNode;
  picture?: ReactNode;
}

/** `loves`: the file its picture shows, for the heart on it. */
type Props = FaceProps & SmallProps & { thing: Thing; loves?: string };

export function Small({ thing, swaps, loves, ...face }: Props) {
  const small = (
    <OpenLink thing={thing} swaps={swaps} className={`thing-${face.as}`} title={face.as === 'still' ? face.says ?? face.name : undefined}>
      <Face {...face} />
    </OpenLink>
  );
  return face.as === 'tile' || face.as === 'still' ? <HeartOn className="on-tile" file={loves}>{small}</HeartOn> : small;
}

/** What stands inside, for what leads to a page of its own too. */
export function Face({ icon, name, more, picture, as, says }: FaceProps) {
  return (
    <>
      {as === 'line' ? <Icon name={icon} size={14} /> : picture ?? <span className="thing-sign"><Icon name={icon} size={20} /></span>}
      {as !== 'still' && (
        <span className="thing-words">
          <b>{says ?? name}</b>
          {as !== 'line' && more && <small>{more}</small>}
        </span>
      )}
    </>
  );
}

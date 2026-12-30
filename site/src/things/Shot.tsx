/** A shot. Opened, the newest version they were shown plays at once, with its other versions beside it. */
import { useState } from 'react';
import { listLength } from '../../shared/length.ts';
import type { Shot as ShotData } from '../../shared/types.ts';
import { shotStanding } from '../desk/standing.ts';
import { frontOf } from '../film/front.ts';
import { StandingWord } from '../ui/Mark.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { OpenedAnyFile } from './OpenedAnyFile.tsx';
import { Gone } from './Gone.tsx';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { OpenedPlace } from './OpenedPlace.tsx';
import { Small, type SmallProps } from './Small.tsx';
import { useMarked } from './waits.ts';

export function Shot({ id, ...rest }: SmallProps & { id: string }) {
  const { film, index } = useHere();
  const shot = index.shot(id)!;
  const face = frontOf(film, shot);
  return <Small {...rest} loves={face?.path} thing={{ kind: 'shot', of: id }} icon="film" name={shot.name} more={<How shot={shot} />}
    picture={face && rest.as !== 'line' ? <Thumb media={face} width={rest.as === 'row' ? 240 : 480} /> : undefined} />;
}

function How({ shot }: { shot: ShotData }) {
  const long = listLength(shot, frontOf(useHere().film, shot));
  return <>{long && <span>{long}</span>}<StandingWord of={shotStanding(shot, useMarked())} /></>;
}

export function OpenedShot({ of, at }: OpenedProps) {
  const { film, index } = useHere();
  const shot = index.shot(of);
  // What is in front stays there while the film around it changes.
  const [file] = useState(() => shot && frontOf(film, shot)?.path);
  if (!shot) return <Gone what="shot" />;
  const lead = (
    <div className="opened-lead">
      {shot.line && <p>{shot.line}</p>}
      <small><How shot={shot} /></small>
    </div>
  );
  if (file) return <OpenedAnyFile of={file} at={at} head={{ name: shot.name, lead }} />;
  return <OpenedPlace id={of} lead={lead}><p className="nothing-yet">No picture of it yet.</p></OpenedPlace>;
}

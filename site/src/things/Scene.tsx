/** A scene. Opened, it shows its shots; each opens from there. */
import type { Scene as SceneData } from '../../shared/types.ts';
import { sceneStanding } from '../desk/standing.ts';
import { sceneFront } from '../film/front.ts';
import { length } from '../ui/format.ts';
import { StandingWord } from '../ui/Mark.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { Gone } from './Gone.tsx';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { OpenedPlace } from './OpenedPlace.tsx';
import { Shot } from './Shot.tsx';
import { Small, type SmallProps } from './Small.tsx';
import { useMarked } from './waits.ts';

export function Scene({ id, ...rest }: SmallProps & { id: string }) {
  const { film, index } = useHere();
  const scene = index.scene(id)!;
  const face = sceneFront(film, scene);
  return <Small {...rest} loves={face?.path} thing={{ kind: 'scene', of: id }} icon="film" name={scene.name} more={<How scene={scene} />}
    picture={face && rest.as !== 'line' ? <Thumb media={face} width={rest.as === 'row' ? 240 : 480} /> : undefined} />;
}

function How({ scene }: { scene: SceneData }) {
  return <><span>{length(scene.seconds)}</span><StandingWord of={sceneStanding(scene, useMarked())} /></>;
}

export function OpenedScene({ of }: OpenedProps) {
  const { index } = useHere();
  const scene = index.scene(of);
  if (!scene) return <Gone what="scene" />;
  const shots = scene.shots.filter((s) => s.state !== 'dropped');
  const lead = (
    <div className="opened-lead">
      {scene.knows && <p>{scene.knows}</p>}
      <small><How scene={scene} /></small>
    </div>
  );
  return (
    <OpenedPlace id={of} lead={lead}>
      <ul className="thing-tiles large">{shots.map((s) => <li key={s.id}><Shot id={s.id} as="tile" /></li>)}</ul>
      {shots.length === 0 && <p className="nothing-yet">No shot in it yet.</p>}
    </OpenedPlace>
  );
}

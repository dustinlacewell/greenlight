/** What was picked under the three dots and needs a form: the shot's name, length and line, its scene, or what it is made with. It stands under the name until it is done. */
import type { Scene, Shot, State } from '../../../shared/types.ts';
import { MadeWith } from '../../element/MadeWith.tsx';
import type { Index } from '../../film-index.ts';
import type { Steering } from '../../steering.ts';
import { ChangeShot } from '../ChangeShot.tsx';
import { MoveScene } from '../MoveScene.tsx';

export type Changing = 'words' | 'scene' | 'uses';
interface Props { what: Changing; film: State; index: Index; shot: Shot; scene: Scene; steering: Steering; onDone: () => void }

export function Changes({ what, film, index, shot, scene, steering, onDone }: Props) {
  return (
    <div className="sp-changes">
      {what === 'words' && <ChangeShot shot={shot} scene={scene} steering={steering} onDone={onDone} />}
      {what === 'scene' && <><MoveScene film={film} index={index} shot={shot} steering={steering} /><button onClick={onDone}>Done</button></>}
      {what === 'uses' && <MadeWith index={index} made={shot} steering={steering} onDone={onDone} />}
    </div>
  );
}

/** "Change it": the shot's name, length and line, its place in the scene, and dropping it. */
import type { Scene, Shot } from '../../shared/types.ts';
import type { Steering } from '../steering.ts';
import { ShotForm } from './ShotForm.tsx';

interface Props { shot: Shot; scene: Scene; steering: Steering; onDone: () => void }

export function ChangeShot({ shot, scene, steering, onDone }: Props) {
  const order = scene.shots.findIndex((s) => s.id === shot.id);
  return (
    <div className="change">
      <ShotForm title="Change this shot" start={{ name: shot.name, seconds: shot.seconds, line: shot.line }} action="Save"
        onCancel={onDone}
        onSave={async (v) => { if (await steering.apply({ op: 'set', id: shot.id, ...v })) onDone(); }} />
      <div className="order">
        <span>Place in the scene</span>
        <button disabled={order === 0} onClick={() => void steering.apply({ op: 'move', id: shot.id, scene: scene.id, index: order - 1 })}>Earlier</button>
        <button disabled={order === scene.shots.length - 1}
          onClick={() => void steering.apply({ op: 'move', id: shot.id, scene: scene.id, index: order + 1 })}>Later</button>
        <button className="drop" onClick={() => void steering.apply({ op: 'set', id: shot.id, state: shot.state === 'dropped' ? 'planned' : 'dropped' },
          shot.state === 'dropped' ? 'Taken back up.' : 'Dropped. Nothing is deleted. Ctrl+Z takes it back.')}>
          {shot.state === 'dropped' ? 'Take it up again' : 'Drop the shot'}
        </button>
      </div>
    </div>
  );
}

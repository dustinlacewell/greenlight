/** The plain way to put a shot into another scene, and back. Dragging stays inside the scene. */
import type { Shot, State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';

interface Props { film: State; index: Index; shot: Shot; steering: Steering }

export function MoveScene({ film, index, shot, steering }: Props) {
  const here = index.sceneOf(shot.id)!;
  const move = (scene: string, place: number, at?: number) => void steering.apply(
    { op: 'move', id: shot.id, scene, index: place, at }, `${shot.name} is now in ${index.nameOf(scene)}.`);
  return (
    <div className="move-scene">
      <select aria-label="Move to another scene" value="" onChange={(e) => move(e.target.value, 999)}>
        <option value="" disabled>Move to another scene</option>
        {film.sections.map((section) => (
          <optgroup key={section.id} label={section.name}>
            {section.scenes.filter((c) => c.id !== here.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
      {shot.moved && shot.moved.from !== here.id && (
        <p>You moved it from {index.nameOf(shot.moved.from)}.
          <button onClick={() => move(shot.moved!.from, shot.moved!.place, shot.moved!.at)}>Undo</button>
        </p>
      )}
    </div>
  );
}

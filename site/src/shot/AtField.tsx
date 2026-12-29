/** "at 0:12": which moment the next note or verdict is about. Typed, or taken from the player. It may stay empty. */
import type { Mark } from '../film/FilmView.tsx';
import { length } from '../ui/format.ts';
import { parseAt } from './at.ts';
import type { Playback } from './playback.ts';

interface Props { file: string; mark?: Mark; onMark: (m?: Mark) => void; playback?: Playback }

export function AtField({ file, mark, onMark, playback }: Props) {
  const typed = (mark?.file === file && mark.typed) || '';
  const take = () => {
    playback!.pause();
    const second = Math.floor(playback!.time());
    onMark({ file, typed: length(second), second });
  };
  return (
    <div className="at-group">
      <label className={`at${typed && parseAt(typed) === undefined ? ' wrong' : ''}`}>
        <span>at</span>
        <input value={typed} placeholder="0:12" aria-label="The second of the film, like 0:12"
          onChange={(e) => onMark(e.target.value ? { file, typed: e.target.value, second: parseAt(e.target.value) } : undefined)} />
      </label>
      {playback && <button className="take" onClick={take}>Take this second</button>}
    </div>
  );
}

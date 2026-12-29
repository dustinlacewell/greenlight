/** "Play what there is", with how long it is. Absent where there is no film to play. */
import { Icon } from '../deck/icons.tsx';
import type { Index } from '../film-index.ts';
import { secondsOf } from '../film/reel.ts';
import { length } from '../ui/format.ts';
import { play } from './open.ts';
import { reelHere } from './playable.ts';

export function PlayButton({ index }: { index: Index }) {
  const reel = reelHere(index);
  const total = secondsOf(reel);
  if (reel.clips.length === 0) return null;
  return (
    <button className="play-all" onClick={play}>
      <Icon name="play" size={20} />
      <span>Play what there is{total === undefined ? '' : `, ${length(total)}`}</span>
    </button>
  );
}

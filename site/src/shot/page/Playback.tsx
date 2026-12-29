/** Under the picture: how it runs, and, for a version that is not the current one, the way to make it that. */
import { clock } from '../../screen/clock.ts';
import { Sign } from '../../screen/signs.tsx';
import { useStage } from './use.ts';

function Clock() {
  const { over, second, length } = useStage('run');
  return <p className="ed-clock"><b>{clock(over ?? second)}</b><span> / {clock(length)}</span></p>;
}

interface Props { onStep: (by: 1 | -1) => void; /** is there one before, and one after */ ends: [boolean, boolean]; onCurrent?: () => void }

export function Playback({ onStep, ends: [before, after], onCurrent }: Props) {
  const stage = useStage();
  const what = stage.playing ? 'Pause' : 'Play';
  return (
    <div className="ed-bar">
      <i />
      <div className="ed-go">
        <button title="The one before (Up)" aria-label="The one before" disabled={!before} onClick={() => onStep(-1)}><Sign name="prev" /></button>
        <button className="ed-key" hidden={!stage.isFilm} title={`${what} (Space)`} aria-label={what} disabled={!stage.plays} onClick={() => stage.play()}><Sign name={stage.playing ? 'pause' : 'play'} /></button>
        <button title="The next one (Down)" aria-label="The next one" disabled={!after} onClick={() => onStep(1)}><Sign name="next" /></button>
        {stage.isFilm && <Clock />}
      </div>
      <div className="ed-tools">{onCurrent && <button className="ed-add sp-current" title="Show this version in the film" onClick={onCurrent}>Make current</button>}</div>
    </div>
  );
}

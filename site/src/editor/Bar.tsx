/** Under the picture: back and forth in what was changed, how the film runs, and a new scene. */
import { clock } from '../screen/clock.ts';
import { Sign } from '../screen/signs.tsx';
import { useEditor } from './use.ts';

function Clock() {
  const { alone, time, layout } = useEditor('run');
  const [now, all] = alone ? [alone.second, alone.tile.film?.seconds ?? 0] : [time, layout.seconds];
  return <p className="ed-clock"><b>{clock(now)}</b><span> / {clock(all)}</span></p>;
}

export function Bar() {
  const editor = useEditor();
  return (
    <div className="ed-bar">
      <div className="ed-tools">
        {!editor.fixed && <>
          <button title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!editor.canUndo} onClick={() => editor.undo()}><Sign name="undo" /></button>
          <button title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!editor.canRedo} onClick={() => editor.redo()}><Sign name="redo" /></button>
        </>}
      </div>
      <div className="ed-go">
        <button className="ed-prev" title="Shot before (Up)" aria-label="Shot before" onClick={() => editor.step(-1)}><Sign name="prev" /></button>
        <button className="ed-key" title={`${editor.playing ? 'Stop' : 'Play'} (Space)`} aria-label={editor.playing ? 'Stop' : 'Play'} disabled={!editor.layout.seconds && !editor.alone} onClick={() => editor.play()}><Sign name={editor.playing ? 'pause' : 'play'} /></button>
        <button className="ed-next" title="Next shot (Down)" aria-label="Next shot" onClick={() => editor.step(1)}><Sign name="next" /></button>
        <Clock />
      </div>
      {!editor.fixed && <button className="ed-add" title="Add a scene at the end" onClick={() => editor.addScene()}>+ Scene</button>}
    </div>
  );
}

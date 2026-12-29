/**
 * The picture: what the film, or one shot, shows now. A press on it plays and stops. What it is called, the sound and the
 * full screen lie on it while the mouse moves there, and leave when it rests.
 */
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { Link } from '../ui/Link.tsx';
import { shotPage, type Editor } from './editor.ts';
import { Sign } from './signs.tsx';
import { useEditor } from './use.ts';

const RESTS_MS = 2200;

/** What stands in the place of the picture where there is none. */
export function insteadOf(e: Pick<Editor, 'tiles' | 'layout' | 'fixed' | 'phone' | 'seen'>): string {
  if (e.seen().media) return '';
  if (e.layout.clips.some((b) => b.laid.film)) return e.layout.seconds ? '' : 'The film is being read';
  if (e.layout.clips.length) return 'The film is gone';
  if (!e.tiles.some((t) => t.film)) return 'Nothing is filmed yet';
  if (e.fixed) return 'No shot is in the film yet';
  return e.phone ? 'Hold a shot below, then put it on the line' : 'Drag a shot onto the line below';
}

function Where() {
  const { shot, name, sub } = useEditor('run').seen();
  return <p className="ed-where">{shot && <Link to={shotPage(shot)} title="Open the shot">{name}</Link>}<span>{sub}</span></p>;
}
function OnIt({ whole }: { whole: () => void }) {
  const editor = useEditor();
  return (
    <div className="ed-over">
      <Where />
      <button className={editor.quiet ? 'off' : ''} title="Sound (M)" aria-label="Sound" aria-pressed={!editor.quiet} onClick={() => editor.mute()}><Sign name={editor.quiet ? 'mute' : 'sound'} /></button>
      {document.fullscreenEnabled && <button className="ed-full" title="Full screen (F)" aria-label="Full screen" onClick={whole}><Sign name="full" /></button>}
    </div>
  );
}

export function Picture({ whole }: { whole: () => void }) {
  const editor = useEditor('run');
  const glass = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rest = useRef(0);
  useLayoutEffect(() => editor.screen.use(canvas.current!), [editor]);
  const away = () => glass.current?.classList.remove('near');
  const moved = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    glass.current!.classList.add('near');
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => { if (!glass.current?.querySelector('.ed-over :hover')) away(); }, RESTS_MS);
  };
  const words = insteadOf(editor);
  return (
    <section className="ed-view" aria-label="The picture" data-help="The film at the place where you are. Move over the line or over a shot below, and it shows that. Press it to play and to stop.">
      <div className="ed-glass" ref={glass} onPointerMove={moved} onPointerLeave={away}>
        <canvas ref={canvas} width={1440} height={603} data-lamp onClick={() => editor.play()} />
        {words && <p className="ed-blank">{words}</p>}
        <OnIt whole={whole} />
      </div>
    </section>
  );
}

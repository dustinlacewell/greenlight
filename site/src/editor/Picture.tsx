/** The picture: what the film, or one shot, shows now. A press on it plays and stops. What it is called, the sound and the full screen lie on it. */
import { useLayoutEffect, useRef } from 'react';
import { FullSign, Glass, SoundSign } from '../screen/Glass.tsx';
import { Link } from '../ui/Link.tsx';
import { shotPage, type Editor } from './editor.ts';
import { useEditor } from './use.ts';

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
function OnIt() {
  const editor = useEditor();
  return <><Where /><SoundSign quiet={editor.quiet} onPress={() => editor.mute()} /><FullSign /></>;
}

export function Picture() {
  const editor = useEditor('run');
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => editor.screen.use(canvas.current!), [editor]);
  const words = insteadOf(editor);
  return (
    <section className="ed-view" aria-label="The picture" data-help="The film at the place where you are. Move over the line or over a shot below, and it shows that. Press it to play and to stop.">
      <Glass on={<OnIt />}>
        <canvas ref={canvas} width={1440} height={603} data-lamp onClick={() => editor.play()} />
        {words && <p className="ed-blank">{words}</p>}
      </Glass>
    </section>
  );
}

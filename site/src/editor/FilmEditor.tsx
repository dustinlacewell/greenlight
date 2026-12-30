/**
 * The film as its owner puts it together. Its regions: the picture; the bar under it, that runs the film; the line with the scenes and their clips; and all the shots there are, that go up
 * beneath the three. `scene`: the one its address names.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { State } from '../../shared/types.ts';
import { wholeScreen } from '../screen/Glass.tsx';
import { Menu } from '../screen/Menu.tsx';
import { Bar } from './Bar.tsx';
import { climb } from './climb.ts';
import { takeHands } from './hand.ts';
import { SideEdge } from '../ui/side/SideEdge.tsx';
import type { SideOf } from '../ui/side/side.ts';
import { filmKeys } from './keys.ts';
import { Library } from './Library.tsx';
import { Line } from './Line.tsx';
import { Picture } from './Picture.tsx';
import { theEditor, useEditor } from './use.ts';
import '../styles/editor.css';
import '../styles/editor-line.css';
import '../styles/editor-shots.css';
import '../styles/editor-desk.css';
import '../styles/editor-phone.css';

function Asked() {
  const editor = useEditor();
  return editor.menu ? <Menu {...editor.menu} onShut={() => editor.shut()} /> : null;
}

/** At the right of the film, where the page is wide enough. */
const LIBRARY: SideOf = { id: 'library', at: 'right', name: 'the library', first: 380, least: 280, most: 0.5 };

export function FilmEditor({ film, scene }: { film: State; scene?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const editor = theEditor();
  useLayoutEffect(() => editor.bring(film), [editor, film]);
  useEffect(() => { if (scene) editor.openAt(scene); }, [editor, scene]);
  useEffect(() => {
    const [hands, climbs, keys] = [takeHands(editor, root.current!), climb(root.current!), filmKeys(editor, wholeScreen)];
    addEventListener('keydown', keys);
    return () => { hands(); climbs(); removeEventListener('keydown', keys); editor.leave(); };
  }, [editor]);
  return (
    <div className={`ed cutroom${editor.fixed ? ' is-fixed' : ''}`} ref={root}>
      <div className="ed-way">
        <div className="ed-room">
          <div className="ed-stage"><Picture /><Bar /><Line /></div>
          <Library />
          <SideEdge side={LIBRARY} />
        </div>
      </div>
      <Asked />
    </div>
  );
}

/** The film on its line: the scenes, the shots in them, the time over them, and where one is. While it is wider than the page a small map of all of it lies beneath. */
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { length } from '../ui/format.ts';
import type { Editor } from './editor.ts';
import { boxAt, xOf, type Box, type Head } from './layout.ts';
import { paintClip, paintMap, paintRuler } from './paint.ts';
import { clock } from '../screen/clock.ts';
import { RANK, toneOfFilm, wantFace, wantSheet, wantWave } from '../screen/sheets.ts';
import { Sign } from '../screen/signs.tsx';
import { useEditor } from './use.ts';

const toned = (tone: string | undefined, left: number, width: number) => ({ left, width, ...(tone ? { '--tone': tone } : {}) }) as CSSProperties;

function Name({ editor, head }: { editor: Editor; head: Head }) {
  const field = useRef<HTMLInputElement>(null);
  const over = useRef(false);
  useEffect(() => { field.current?.focus(); field.current?.select(); }, []);
  const end = (keep: boolean) => { if (!over.current) { over.current = true; editor.endNaming(keep ? field.current?.value : undefined); } };
  return <input ref={field} defaultValue={editor.naming?.fresh ? '' : head.scene.name} placeholder="Name of the scene" maxLength={80} aria-label="Name of the scene" onBlur={() => end(true)}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }} />;
}
function SceneHead({ editor, head }: { editor: Editor; head: Head }) {
  const { id, name } = head.scene;
  const small = head.width < 120;
  return (
    <div className={`ed-scene${editor.held === id ? ' held' : ''}`} data-id={id} style={toned(toneOfFilm(head.first?.film), head.x + editor.pad, head.width)} title={small ? `${name}, ${length(head.seconds)}` : name}>
      {editor.naming?.id === id ? <Name editor={editor} head={head} /> : <b>{name}</b>}
      <span>{head.seconds && !small ? length(head.seconds) : ''}</span>
      {!editor.fixed && <button title="What can be done with this scene" aria-label={`Menu of ${name}`} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); editor.sceneMenu(id, r.left, r.bottom + 4); }}><Sign name="dots" /></button>}
    </div>
  );
}
/** One of them is reached with Tab: the one that is chosen, or where one is. Up and Down go to the others. */
function ClipOnLine({ editor, box, reached }: { editor: Editor; box: Box; reached: boolean }) {
  const { clip, film, seconds } = box.laid;
  const name = box.laid.shot.name;
  const words = film ? `${name}, ${seconds ? length(seconds) : 'being read'}` : `${name}. The film is gone.`;
  return (
    <div className={`ed-clip${editor.selected === clip.id ? ' chosen' : ''}${editor.held === clip.id ? ' held' : ''}${film ? '' : ' gone'}`} data-id={clip.id} role="button" tabIndex={reached ? 0 : -1} aria-label={words}
      title={film ? undefined : name} style={toned(toneOfFilm(film), box.x + editor.pad, Math.max(3, box.width - 2))}>
      <canvas />
      <b>{film ? (box.width > 54 ? name : '') : 'The film is gone'}</b>
      {!editor.fixed && !!film && !!seconds && <><u data-side="from" /><u data-side="to" /></>}
    </div>
  );
}

function Playhead() {
  const editor = useEditor('run');
  return <div className="ed-playhead" hidden={!editor.layout.seconds} style={{ transform: `translateX(${xOf(editor.layout, editor.time) + editor.pad}px)` }} />;
}
/** Its words stay on the line: near an end they lie beside it. */
const WORDS = 220;
function Skim() {
  const editor = useEditor('run');
  const { over, layout, roll, width } = editor;
  if (!over || 'tile' in over) return null;
  const x = xOf(layout, over.time);
  const at = x - (roll?.scrollLeft ?? 0);
  return <div className={`ed-skim${at > width - WORDS ? ' left' : at < WORDS / 2 ? ' right' : ''}`} style={{ transform: `translateX(${x}px)` }}><b>{editor.seen().name}{'  '}{clock(over.time)}</b></div>;
}

/** Draws what is in sight, and asks for what is not there yet: first of what is in sight, then of the rest. */
function paint(editor: Editor, line: HTMLElement): void {
  const { roll, layout, pad, width } = editor;
  if (!roll || !width) return;
  const [from, to] = [roll.scrollLeft - 300, roll.scrollLeft + width + 300];
  const clips = new Map([...line.querySelectorAll<HTMLElement>('.ed-clip')].map((el) => [el.dataset.id, el]));
  for (const box of layout.clips) {
    const { film, clip } = box.laid;
    const x = box.x + pad;
    if (film) {
      const rank = x < to && x + box.width > from ? RANK.sight : RANK.later;
      wantFace(film, rank); wantSheet(film, rank); wantWave(film, rank);
    }
    const el = clips.get(clip.id);
    if (el) paintClip(el, box, x, from, to);
  }
  const left = Math.max(0, roll.scrollLeft - 200);
  paintRuler(line.querySelector('.ed-ruler')!, layout, editor.scale, pad, left, Math.min(editor.laneWidth, left + width + 400));
  const map = line.querySelector<HTMLElement>('.ed-map');
  if (!map) return;
  paintMap(map.querySelector('canvas')!, layout, editor.laneWidth, (b) => toneOfFilm(b.laid.film));
  const k = map.clientWidth / editor.laneWidth;
  Object.assign(map.querySelector('i')!.style, { left: `${roll.scrollLeft * k}px`, width: `${width * k}px` });
}

export function Line() {
  const editor = useEditor();
  const line = useRef<HTMLElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const { layout, pad } = editor;
  useLayoutEffect(() => {
    editor.roll = roll.current!;
    const size = new ResizeObserver(() => editor.resize(roll.current!.clientWidth));
    size.observe(roll.current!);
    editor.resize(roll.current!.clientWidth);
    return () => { size.disconnect(); editor.roll = undefined; };
  }, [editor]);
  useLayoutEffect(() => { editor.follow(); paint(editor, line.current!); });
  const due = useRef(0);
  const scrolled = () => { cancelAnimationFrame(due.current); due.current = requestAnimationFrame(() => { if (line.current) paint(editor, line.current); }); };
  const reached = editor.selected ?? boxAt(layout, editor.time)?.laid.clip.id ?? layout.clips[0]?.laid.clip.id;
  return (
    <section className="ed-line" aria-label="The film" ref={line} data-help={editor.fixed ? 'The film: its scenes, and the shots in them. Press a shot to go there, twice to open its page.' : 'The film: its scenes, and the shots in them. Drag a shot to move it, pull its edge to trim it, press it twice to open its page.'}>
      <div className="ed-roll" ref={roll} onScroll={scrolled}>
        <div className={`ed-lane${editor.gliding ? ' glide' : ''}`} style={{ width: editor.laneWidth }}>
          <canvas className="ed-ruler" />
          {layout.scenes.map((head) => <SceneHead key={head.scene.id} editor={editor} head={head} />)}
          {layout.clips.map((box) => <ClipOnLine key={box.laid.clip.id} editor={editor} box={box} reached={box.laid.clip.id === reached} />)}
          {layout.scenes.filter((s) => !s.clips).map((s) => <div key={s.scene.id} className="ed-hollow" style={{ left: s.x + pad, width: s.width }}>{editor.fixed || !editor.tiles.some((t) => t.film) ? 'No shot' : 'Drag shots here'}</div>)}
          <Skim />
          <Playhead />
        </div>
      </div>
      {editor.overflows && <div className="ed-map" title="The whole film. The frame is what the line shows. Press it twice to see all of it."><canvas /><i /></div>}
    </section>
  );
}

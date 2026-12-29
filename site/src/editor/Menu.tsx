/** What can be done with a shot or a scene, at the place where it was asked. The arrows walk through it, Esc puts it away. */
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { Editor } from './editor.ts';
import { useEditor } from './use.ts';

const EDGE = 8;

function Open({ editor, menu: { rows, x, y } }: { editor: Editor; menu: NonNullable<Editor['menu']> }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const was = document.activeElement as HTMLElement | null;
    const { width, height } = el.getBoundingClientRect();
    el.style.left = `${Math.max(EDGE, Math.min(x, innerWidth - width - EDGE))}px`;
    el.style.top = `${Math.max(EDGE, y + height > innerHeight - EDGE ? y - height : y)}px`;
    el.querySelector('button')?.focus({ preventScroll: true });
    return () => { if (was?.isConnected && (document.activeElement === document.body || el.contains(document.activeElement))) was.focus({ preventScroll: true }); };
  }, [x, y]);
  const walk = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...box.current!.querySelectorAll('button')];
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length].focus();
  };
  return (
    <div className="ed-menu" role="menu" ref={box} onKeyDown={walk}>
      {rows.map((row, i) => (row ? <button key={i} role="menuitem" onClick={() => { editor.shut(); row.do(); }}>{row.text}<span>{row.key}</span></button> : <hr key={i} />))}
    </div>
  );
}
export function Menu() {
  const editor = useEditor();
  return editor.menu ? <Open editor={editor} menu={editor.menu} /> : null;
}

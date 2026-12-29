/** The keys of the Film page. Those of the whole site stand still here, but for Shift and a number: the places (keys.ts). */
import type { Editor } from './editor.ts';

/** what is told of them under "?" */
export const FILM_KEYS = [['Space', 'play'], ['← →', 'one frame, with Shift one second'], ['↑ ↓', 'the shot before, the next shot'], ['Home  End', 'the start, the end'], ['Enter', 'open the shot'], ['Shift+F10', 'what can be done with it'],
  ['Delete', 'take it out of the film'], ['Ctrl+Z', 'undo'], ['Ctrl+Y', 'redo'], ['+  −', 'a larger or smaller line, also with Ctrl and the wheel'], ['Shift+Z', 'the whole film'], ['M', 'sound'], ['F', 'whole screen']];

const FRAME = 1 / 24;

export function filmKeys(editor: Editor, whole: () => void) {
  const change = (f: () => void) => { if (!editor.fixed) f(); };
  const plain: Record<string, (e: KeyboardEvent) => void> = {
    ' ': () => editor.play(), k: () => editor.play(),
    Delete: () => change(() => editor.remove()), Backspace: () => change(() => editor.remove()),
    ArrowLeft: (e) => editor.seek(editor.time - (e.shiftKey ? 1 : FRAME)), ArrowRight: (e) => editor.seek(editor.time + (e.shiftKey ? 1 : FRAME)),
    ArrowUp: () => editor.step(-1), ArrowDown: () => editor.step(1), Home: () => editor.seek(0), End: () => editor.seek(editor.layout.seconds),
    '+': () => editor.zoom(editor.scale * 1.5), '=': () => editor.zoom(editor.scale * 1.5), '-': () => editor.zoom(editor.scale / 1.5), Z: () => editor.showWhole(),
    m: () => editor.mute(), f: whole,
  };
  /** Enter opens the shot that has the focus, else the one that is chosen. */
  const enter = (at: HTMLElement): boolean => {
    if (at.closest('button, a, input')) return false;
    const [card, clip] = [at.closest<HTMLElement>('.ed-card')?.dataset.shot, at.closest<HTMLElement>('.ed-clip')?.dataset.id ?? editor.selected];
    if (card) editor.openShot(card); else if (clip) editor.openShotOf(clip);
    return !!(card || clip);
  };
  return (e: KeyboardEvent): void => {
    const at = e.target as HTMLElement;
    if (at.matches?.('textarea, select, input:not([type=range], [type=checkbox])') || document.querySelector('.help, .opened')) return;
    const holds = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    let hit = true;
    if (e.key === 'Escape') { if (editor.menu) editor.shut(); else if (!editor.letGo?.()) editor.closeAlone(); }
    else if (holds && key === 'z') change(() => (e.shiftKey ? editor.redo() : editor.undo()));
    else if (holds && key === 'y') change(() => editor.redo());
    else if (holds || e.altKey) hit = false;
    else if (e.key === 'Enter') hit = enter(at);
    // The menu, the box that is ticked and the slider keep their own.
    else if ((e.key === ' ' && at.closest?.('.ed-menu, [type=checkbox]')) || (at.matches?.('[type=range]') && /^(Arrow|Home|End)/.test(e.key))) hit = false;
    else if (plain[e.key]) plain[e.key](e);
    else hit = false;
    if (hit) e.preventDefault();
  };
}

/** The keys of the Film page. Those of the whole site stand still here, but for Shift and a number: the places (keys.ts). */
import type { Editor } from './editor.ts';
import { boxAt } from './layout.ts';

const TOLD = [['Space', 'play'], ['← →', 'one frame, with Shift one second'], ['↑ ↓', 'the shot before, the next shot'], ['Home  End', 'the start, the end'], ['Enter', 'open the shot'], ['Shift+F10', 'what can be done with it'],
  ['Delete', 'take it out of the film'], ['Ctrl+Z', 'undo'], ['Ctrl+Y', 'redo'], ['+  −', 'a larger or smaller line, also with Ctrl and the wheel'], ['Shift+Z', 'the whole film'], ['M', 'sound'], ['F', 'whole screen']];
const CHANGES = ['Delete', 'Ctrl+Z', 'Ctrl+Y'];
/** What is told of them under "?". `fixed`: where nothing may be changed. */
export const keysTold = (fixed: boolean): string[][] => TOLD.filter(([key]) => !fixed || !CHANGES.includes(key));

const FRAME = 1 / 24;

export function filmKeys(editor: Editor, whole: () => void) {
  const change = (f: () => void) => { if (!editor.fixed) f(); };
  const clipOf = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.<HTMLElement>('.ed-clip')?.dataset.id;
  /** The focus goes along from shot to shot. */
  const step = (e: KeyboardEvent, by: -1 | 1) => {
    editor.step(by);
    const next = clipOf(e) && boxAt(editor.layout, editor.time)?.laid.clip.id;
    if (!next) return;
    editor.select(next);
    editor.after(() => document.querySelector<HTMLElement>(`.ed-clip[data-id="${CSS.escape(next)}"]`)?.focus({ preventScroll: true }));
  };
  const plain: Record<string, (e: KeyboardEvent) => void> = {
    ' ': () => editor.play(), k: () => editor.play(),
    Delete: (e) => change(() => editor.remove(clipOf(e) ?? editor.selected)), Backspace: (e) => change(() => editor.remove(clipOf(e) ?? editor.selected)),
    ArrowLeft: (e) => editor.seek(editor.time - (e.shiftKey ? 1 : FRAME)), ArrowRight: (e) => editor.seek(editor.time + (e.shiftKey ? 1 : FRAME)),
    ArrowUp: (e) => step(e, -1), ArrowDown: (e) => step(e, 1), Home: () => editor.seek(0), End: () => editor.seek(editor.layout.seconds),
    '+': () => editor.zoom(editor.scale * 1.5), '=': () => editor.zoom(editor.scale * 1.5), '-': () => editor.zoom(editor.scale / 1.5), Z: () => editor.showWhole(),
    m: () => editor.mute(), f: whole,
  };
  /** The menu of what has the focus, at its place. */
  const menu = (at: HTMLElement): boolean => {
    const it = at.closest?.<HTMLElement>('.ed-clip, .ed-scene, .ed-card');
    if (!it) return false;
    const { left, top } = it.getBoundingClientRect();
    const [x, y] = [left + 12, top + 24];
    if (it.matches('.ed-card')) editor.shotMenu(it.dataset.shot!, x, y);
    else if (it.matches('.ed-clip')) editor.clipMenu(it.dataset.id!, x, y);
    else if (!editor.fixed) editor.sceneMenu(it.dataset.id!, x, y);
    return true;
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
    else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) hit = menu(at);
    // The menu, the box that is ticked and the slider keep their own.
    else if ((e.key === ' ' && at.closest?.('.ed-menu, [type=checkbox]')) || (at.matches?.('[type=range]') && /^(Arrow|Home|End)/.test(e.key))) hit = false;
    else if (plain[e.key]) plain[e.key](e);
    else hit = false;
    if (hit) e.preventDefault();
  };
}

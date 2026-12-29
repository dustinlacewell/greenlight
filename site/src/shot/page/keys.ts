/** The keys of a shot's page. All others, such as the places and the next shot, are those of the whole site (keys.ts). */
import type { Stage } from './stage.ts';

const TOLD = [['Space', 'play'], ['← →', 'one second'], ['↑ ↓', 'the one before, the next one'], ['1 to 4', 'the mark'], ['N', 'write'], ['Enter', 'send'], ['Esc', 'let go of the second or the drawing'], ['H', 'love it, or not'],
  ['M', 'sound'], ['F', 'whole screen'], ['J  K', 'next shot, earlier shot'], ['R', 'bring a picture'], ['Ctrl+Z', 'take back']];
const CHANGES = ['1 to 4', 'N', 'Enter', 'Esc', 'H', 'R', 'Ctrl+Z'];
/** What is told of them under "?". `fixed`: where nothing may be changed. */
export const shotKeysTold = (fixed: boolean): string[][] => TOLD.filter(([key]) => !fixed || !CHANGES.includes(key));

interface Acts { stage: Stage; step: (by: 1 | -1) => void; whole: () => void; /** false where nothing was held */ letGo: () => boolean; write: () => void }

export function shotKeys({ stage, step, whole, letGo, write }: Acts) {
  const plain: Record<string, () => void> = {
    ' ': () => stage.play(), ArrowUp: () => step(-1), ArrowDown: () => step(1), ArrowLeft: () => stage.seek(stage.second - 1), ArrowRight: () => stage.seek(stage.second + 1),
    m: () => stage.mute(), f: whole, n: write,
  };
  return (e: KeyboardEvent): void => {
    const at = e.target as HTMLElement;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.help, .opened, .keys, .lightbox, .ed-menu')) return;
    if (at.matches?.('textarea, select, input')) return;
    // A button that was reached with the keys is pressed with Space; one that was clicked is not pressed again.
    if (e.key === ' ' && at.matches?.('button:focus-visible, summary, video, audio')) return;
    if (e.key === 'Escape') { if (letGo()) e.preventDefault(); return; }
    const act = plain[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
}

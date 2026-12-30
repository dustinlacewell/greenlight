/**
 * Tells every thing of the console on the page where the two lights of the room are: `--console-n --console-e --console-s --console-w`, the film on its
 * four sides, and `--console-side`, how far to the right of the lamp it lies. The film is told by the table under the page (ui/table).
 */
import { aside, fallOn, type Fall, type Film } from './fall.ts';

let film: Film | undefined;
let asked = 0;
/** what each thing was told last */
const told = new WeakMap<HTMLElement, string>();
const THINGS = '.in-light';

const colour = ([r, g, b, a]: Fall) => `rgb(${r} ${g} ${b} / ${a.toFixed(2)})`;

function tell(): void {
  asked = 0;
  const things = [...document.querySelectorAll<HTMLElement>(THINGS)];
  // All is measured first and written after, so that the page is laid out once.
  const boxes = things.map((t) => t.getBoundingClientRect());
  things.forEach((thing, i) => {
    const box = boxes[i];
    if (!box.width || box.bottom < -80 || box.top > innerHeight + 80) return;
    const side = aside(box, innerWidth).toFixed(2);
    const falls = film && fallOn(film, box);
    const words = falls ? [falls.n, falls.e, falls.s, falls.w].map(colour) : [];
    const all = `${side} ${words.join()}`;
    if (told.get(thing) === all) return;
    told.set(thing, all);
    thing.style.setProperty('--console-side', side);
    ['--console-n', '--console-e', '--console-s', '--console-w'].forEach((name, k) => (words[k] ? thing.style.setProperty(name, words[k]) : thing.style.removeProperty(name)));
  });
}
const soon = () => { asked ||= requestAnimationFrame(tell); };

/** Something new stands on the page, or something moved. */
export const roomChanged = soon;
/** The film as it shines now; without one it is dark. */
export function filmShines(next?: Film): void { film = next; soon(); }

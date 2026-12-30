/**
 * Lays the light of the picture that is looked at on the table (Table.tsx). The two small canvases take turns, so that one
 * light passes into the next; their blur is the whole softness. The colour goes to every edge by `--table-glow` (colour.css), a step at a time and never
 * while the page scrolls: each step draws every edge of the page anew. And
 * the light itself, dot by dot, to the things of the console (console/room).
 */
import { filmShines } from '../../console/room/room.ts';
import { brightest, colourOf } from './brightest.ts';
import { nearer, type Colour } from './nearer.ts';

type Lamp = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
const PICTURES = '#root :is(img, video, canvas[data-lamp])';
const LOOK_MS = 400;
const MOVES_MS = 160;
/** the page rests again so long after it scrolled last */
const RESTS_MS = 180;
/** where no picture shines: as it stands in colour.css */
const NONE: Colour = [109, 116, 136];
/** the light reaches this much further than the picture */
const WIDER = 1.42;
const HIGHER = 1.75;

const isFilm = (l: Lamp): l is HTMLVideoElement => l.tagName === 'VIDEO';
/** a picture that is drawn on the page itself: it may be another one at any time */
const isDrawn = (l: Lamp): l is HTMLCanvasElement => l.tagName === 'CANVAS';
const ready = (l: Lamp) => (isFilm(l) ? l.readyState > 1 : isDrawn(l) || (l.complete && l.naturalWidth > 0));

export function lightRoom(spill: HTMLElement): () => void {
  const sheets = [...spill.querySelectorAll('canvas')];
  const pens = sheets.map((s) => s.getContext('2d', { willReadFrequently: true })!);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let lamp: Lamp | undefined;
  let shown = '';
  let top = 0;
  let dots: Uint8ClampedArray | undefined;
  let [glow, aim]: [Colour, Colour] = [NONE, NONE];
  let scrolled = 0;

  const shine = () => filmShines(lamp && dots && { box: lamp.getBoundingClientRect(), dots, wide: 32, high: 14 });
  const glowOn = () => {
    const next = performance.now() - scrolled > RESTS_MS ? nearer(glow, aim, still.matches) : glow;
    if (next === glow) return;
    glow = next;
    document.documentElement.style.setProperty('--table-glow', `rgb(${glow.map(Math.round).join(' ')})`);
  };
  const follow = () => {
    if (!lamp?.isConnected) return;
    const b = lamp.getBoundingClientRect();
    const [w, h] = [b.width * WIDER, b.height * HIGHER];
    spill.style.width = `${w}px`;
    spill.style.height = `${h}px`;
    spill.style.transform = `translate(${b.left - (w - b.width) / 2}px, ${b.top - (h - b.height) / 2}px)`;
  };
  const paint = (l: Lamp) => {
    try {
      pens[top].drawImage(l, 0, 0, 32, 14);
      dots = pens[top].getImageData(0, 0, 32, 14).data;
      const colour = colourOf(dots);
      if (colour) aim = colour as Colour;
    } catch { dots = undefined; /* a picture from elsewhere gives no light */ }
  };
  const look = () => {
    if (document.hidden) return;
    const all = [...document.querySelectorAll<Lamp>(PICTURES)];
    const next = all[brightest(all.map((l) => l.getBoundingClientRect()), innerWidth, innerHeight)];
    const name = next && !isDrawn(next) ? next.currentSrc : '';
    if (!next) {
      lamp = undefined; shown = '';
      sheets.forEach((s) => s.classList.remove('on'));
      aim = NONE;
    } else if ((next !== lamp || name !== shown) && ready(next)) {
      lamp = next; shown = name; top ^= 1;
      paint(next);
      sheets[top].classList.add('on');
      sheets[top ^ 1].classList.remove('on');
    }
    follow();
    shine();
  };
  const moves = () => { glowOn(); if (lamp && (isDrawn(lamp) || (isFilm(lamp) && !lamp.paused)) && !still.matches && !document.hidden) { paint(lamp); shine(); } };

  /** a film that stands was moved to another second */
  const onSeek = ({ target }: Event) => { if (target === lamp && lamp) { paint(lamp); shine(); } };
  let asked = 0;
  const onScroll = () => { scrolled = performance.now(); asked ||= requestAnimationFrame(() => { asked = 0; follow(); shine(); }); };
  const timers = [setInterval(look, LOOK_MS), setInterval(moves, MOVES_MS)];
  // Scrolling is heard on its way down: what scrolls is a part of the page, never the page.
  addEventListener('scroll', onScroll, { capture: true, passive: true });
  addEventListener('resize', onScroll);
  addEventListener('seeked', onSeek, { capture: true });
  look();
  return () => {
    timers.forEach(clearInterval);
    cancelAnimationFrame(asked);
    removeEventListener('scroll', onScroll, { capture: true });
    removeEventListener('resize', onScroll);
    removeEventListener('seeked', onSeek, { capture: true });
  };
}

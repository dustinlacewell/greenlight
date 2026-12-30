/** How wide the library is where it stands at the right of the film. The style holds it between a card's width and half of the page; here is what one asked for. Pure but for its place in the browser. */
export const LEAST = 280;
export const FIRST = 380;
const KEY = 'greenlight.library.wide';
const STEP = 24;

/** The width for a page this wide. */
export const within = (wide: number, page: number): number => Math.round(Math.max(LEAST, Math.min(wide, page / 2)));

/** What a key on the edge asks for: the edge goes where the arrow points, so to the left is wider. */
export function byKey(key: string, wide: number): number | undefined {
  if (key === 'ArrowLeft') return wide + STEP;
  if (key === 'ArrowRight') return wide - STEP;
  if (key === 'Home') return Infinity;
  if (key === 'End') return LEAST;
  return undefined;
}

export function kept(): number {
  try { return Number(localStorage.getItem(KEY)) || FIRST; } catch { return FIRST; }
}
export function keep(wide: number): void {
  try { localStorage.setItem(KEY, String(wide)); } catch { /* it lasts as long as the page */ }
}

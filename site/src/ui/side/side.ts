/** How wide a side of a page is that can be pulled wider and narrower. Pure but for its place in the browser. */
export interface SideOf {
  /** its width is kept under this name */
  id: string;
  /** the side of the page on which it stands */
  at: 'left' | 'right';
  /** what it holds, for who can't see it */
  name: string;
  /** in px: before anybody pulled it, and what its cards need */
  first: number;
  least: number;
  /** the share of the page it never passes */
  most: number;
}
const STEP = 24;
const keyOf = ({ id }: SideOf) => `greenlight.${id}.wide`;

/** The width for a page this wide. */
export const within = ({ least, most }: SideOf, wide: number, page: number): number => Math.round(Math.max(least, Math.min(wide, page * most)));

/** What a key on the edge asks for: the edge goes where the arrow points. */
export function byKey({ at, least }: SideOf, key: string, wide: number): number | undefined {
  if (key === 'Home') return Infinity;
  if (key === 'End') return least;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return undefined;
  return (key === 'ArrowRight') === (at === 'left') ? wide + STEP : wide - STEP;
}

export function kept(side: SideOf): number {
  try { return Number(localStorage.getItem(keyOf(side))) || side.first; } catch { return side.first; }
}
export function keep(side: SideOf, wide: number): void {
  try { localStorage.setItem(keyOf(side), String(wide)); } catch { /* it lasts as long as the page */ }
}

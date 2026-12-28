/** How long a pulled edge makes a thing. Pure. */
export const pulled = (seconds: number, pixels: number, perSecond: number): number =>
  Math.max(5, Math.round((seconds + pixels / perSecond) / 5) * 5);

/** From amounts of light to what a page can lay over itself. A page mixes what it shows, not light: so the share of each sheet is solved such that the two agree. Pure. */
export const shown = (l: number): number => { const c = Math.min(1, Math.max(0, l)); return c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055; };
export const lightOf = (c: number): number => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);

/** How much white laid over `under` shows the same as `more` light on it. */
export const whiteOver = (under: number, more: number): number => { const [a, b] = [shown(under), shown(under + more)]; return a >= 1 ? 0 : (b - a) / (1 - a); };
/** How much black laid over `under` leaves only `left` of it. */
export const blackOver = (under: number, left: number): number => { const a = shown(under); return a <= 0 ? 0 : Math.max(0, 1 - shown(left) / a); };
/** Both in one sheet: over a ground of this light it looks like `wanted`. */
export function over(ground: number, wanted: number): { white: boolean; share: number } {
  return wanted >= ground ? { white: true, share: whiteOver(ground, wanted - ground) } : { white: false, share: blackOver(ground, wanted) };
}

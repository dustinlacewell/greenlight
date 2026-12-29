/**
 * Pictures of any shape in rows of one width: each whole, in its order, none cropped. Every way to break them into rows
 * is weighed, and the one whose rows come nearest to a good height is taken (as Knuth and Plass break a paragraph).
 * Where two ways are as good, the first picture is the large one. Pure.
 */
export interface Room { width: number; gap: number; /** no picture is taller */ most: number }
export interface MosaicRow { /** the place of its first picture, and how many stand in it */ from: number; many: number }

/** How tall a row should be: a few are looked at, many are looked over. */
export const goodHeight = (many: number, width: number): number => (many > 5 ? Math.max(100, .2 * width) : Math.max(150, .25 * width));

/** As tall as it is when its pictures fill the width. */
export const heightOf = (shapes: number[], { width, gap }: Pick<Room, 'width' | 'gap'>): number =>
  (width - gap * (shapes.length - 1)) / shapes.reduce((a, b) => a + b, 0);

const SAME = 1e-9;
export function arrange(shapes: number[], room: Room): MosaicRow[] {
  const good = Math.min(room.most, goodHeight(shapes.length, room.width));
  const cost = (from: number, to: number) => {
    const height = heightOf(shapes.slice(from, to), room);
    return height > 0 ? Math.log(Math.min(height, room.most) / good) ** 2 : Infinity;
  };
  /** the best way for all from here on */
  const best: { cost: number; to: number }[] = [];
  best[shapes.length] = { cost: 0, to: shapes.length };
  for (let from = shapes.length - 1; from >= 0; from--) {
    best[from] = { cost: Infinity, to: from + 1 };
    for (let to = from + 1; to <= shapes.length; to++) {
      const all = cost(from, to) + best[to].cost;
      if (all < best[from].cost - SAME) best[from] = { cost: all, to };
    }
  }
  const rows: MosaicRow[] = [];
  for (let from = 0; from < shapes.length; from = best[from].to) rows.push({ from, many: best[from].to - from });
  return rows;
}

/** The one that plays has a row of its own; those before and after it are arranged around it. */
export function arrangeAround(shapes: number[], room: Room, playing?: number): MosaicRow[] {
  if (playing === undefined || !shapes[playing]) return arrange(shapes, room);
  const after = playing + 1;
  return [...arrange(shapes.slice(0, playing), room), { from: playing, many: 1 }, ...arrange(shapes.slice(after), room).map((r) => ({ ...r, from: r.from + after }))];
}

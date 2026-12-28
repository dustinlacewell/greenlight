/** How near one looks at a picture that is larger than its room, and which spot stays under the finger. Pure. */
export const CLOSEST = 8;

/** 1: the whole picture. */
export const nearer = (zoom: number, by: number): number => Math.max(1, Math.min(CLOSEST, zoom * by));
/** Two fingers that were `from` apart are `to` apart now. */
export const pinched = (zoom: number, from: number, to: number): number => (from > 0 ? nearer(zoom, to / from) : zoom);
/** One notch of a wheel makes it about half as large again; a hard spin is no more than one notch. `lines`: the wheel counts lines, not dots. */
export const turnOf = (delta: number, lines = false): number => 2 ** (-Math.max(-120, Math.min(120, delta * (lines ? 40 : 1))) / 200);
/** Where a place lies on a side of the picture, as a part of it. */
export const partOf = (start: number, size: number, place: number): number => (size > 0 ? Math.max(0, Math.min(1, (place - start) / size)) : 0);
/** How far the room is to be scrolled so that this part of the side comes to lie at the place. */
export const drift = (start: number, size: number, part: number, place: number): number => start + part * size - place;

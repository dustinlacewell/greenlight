import type { SideOf } from '../ui/side/side.ts';

/** The clips at the left of the picture, where the page is wide enough: one side for Judge and the page of a shot, as wide in both. */
export const CLIPS: SideOf = { id: 'judge', at: 'left', name: 'the clips', first: 272, least: 224, most: 0.35 };
/** the rows a set of cards has in it before the rest is asked for */
export const TALL = 8;

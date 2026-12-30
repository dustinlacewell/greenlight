/**
 * The new page of the Director and its menu are looked at before they take the place of the old ones: only who opens the
 * site with `?keys` at the end of the address sees them, until the page is loaded anew. When they are taken, this file goes,
 * and with it the old page: DirectorPage, TalkList, WritingBox, Reply, NowLine, Questions and PointAt in src/director,
 * Mosaic and Tile in src/mosaic, styles/director.css and styles/mosaic.css.
 */
export const KEYS_ON_TRIAL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('keys');

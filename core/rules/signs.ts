/** Short names made of what a thing says. Pure. */
import { createHash } from 'node:crypto';
import { strip } from '../formats/text.ts';

const sha1 = (text: string): string => createHash('sha1').update(text, 'utf8').digest('hex');
/** Four signs name an open line, so that it can be answered without quoting it. */
export const signOf = (line: string): string => sha1(strip(line)).slice(0, 4);
/** Eight name their own words, where a page gives a thing no name. */
export const shortOf = (text: string): string => sha1(text).slice(0, 8);

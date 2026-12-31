import { join } from 'node:path';
import { pages } from '../shared/folders.ts';

/** One of the director's files, in the production at `root`. */
export const ownFile = (root: string, name: string): string => join(root, pages.director, name);

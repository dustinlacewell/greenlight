import { join } from 'node:path';
import { pages } from '../../shared/folders.ts';

/** The site's own cache of what it made from pictures and films; a site that may write nothing in the production keeps it elsewhere. All of it may be deleted. */
export const cacheRoot = (root: string): string => process.env.GREENLIGHT_CACHE || join(root, pages.small);

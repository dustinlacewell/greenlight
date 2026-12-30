import { join } from 'node:path';

/** What the site keeps for the director, in the folder of the `cache` that the sweep leaves alone (src/greenlight/production.py, own_cache). */
export const ownFile = (root: string, cache: string, name: string): string => join(root, cache, 'greenlight', 'director', name);

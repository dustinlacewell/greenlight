/** Which files are works, and which are tries on the way to them. Nothing is left out: a try is only named as one. Pure. */
import { dayOf } from '../../../shared/history.ts';
import { inWork } from '../effort-media.ts';
import { groupBy } from './group.ts';

/** Folders of tries, searches and older copies: the pieces of the work, not what came of it. */
const SCRAPS = /\/(tries|try|search|look|looks|view|raw|earlier|old|before|critics|hunt|hunter|strips?|sheets?)\//;

/** `told`: what was shown, judged, loved or named by a step is a work wherever it lies. */
export const isTry = (path: string, told: Set<string>): boolean => !told.has(path) && (SCRAPS.test(path) || inWork(path));

export const byDay = <T extends { mtime: number }>(all: T[]): Map<string, T[]> => groupBy(all, (x) => dayOf(x.mtime));

/**
 * The pages that news is made of, and the one file the director's program writes about it,
 * `CACHE/greenlight/news/JOB.json` (docs/formats/news.md).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFeed } from '../../shared/feed.ts';
import { DIR, pages } from '../../shared/folders.ts';
import type { BoardRow } from '../../shared/types.ts';
import type { Heard } from '../../../core/formats/allowance.ts';
import { keptAllowance } from '../allowance/file.ts';
import { readBeginnings, type Began } from '../at-work/makers.ts';
import { settingsOf } from '../director/settings.ts';
import { readBoard } from '../read/board.ts';
import { feedPages } from '../read/feeds.ts';
import { unix } from '../../../core/formats/text.ts';
import { readPage } from '../../../core/store/page.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { weekOf } from './pace.ts';
import type { Week } from '../../../core/rules/pace.ts';
import type { Asleep } from './who.ts';
import type { Posted } from './words.ts';

export interface Marks { follows: string[]; told: string[]; asleep?: Asleep }
/** `woke`: when it was last woken or let go of, in epoch milliseconds; 0 if never */
export interface Handed { told: string[]; woke: number }

export interface NewsDisk {
  events(): Posted[];
  /** what `greenlight` keeps of this maker */
  marks(job: string): Marks;
  handed(job: string): Handed;
  keep(job: string, handed: Handed): void;
  began(): Began[];
  board(): BoardRow[];
  allowance(now: number): Heard | undefined;
  week(): Week;
}

const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((one): one is string => typeof one === 'string') : []);
const two = (n: number) => String(n).padStart(2, '0');
/** As `greenlight` writes a time: local, with seconds. */
export const stampOf = (at: number): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};

/** What a page of the cache holds. A broken one is an error, or the next writing would wipe what it held. Pure. */
const record = (text: string): Record<string, unknown> => (text ? ((JSON.parse(unix(text)) ?? {}) as Record<string, unknown>) : {});

export function newsDisk(root: string): NewsDisk {
  const text = (rel: string): string => { try { return readFileSync(join(root, rel), 'utf8'); } catch { return ''; } };
  const json = (rel: string) => readPage(join(root, rel), record);
  const own = (kind: 'feed' | 'news', job: string) => `${DIR.cache}/greenlight/${kind}/${job}.json`;
  const placeOf = (page: string) => page.slice(DIR.areas.length + 1, -'/room/feed.jsonl'.length);
  return {
    events: () => feedPages(root).flatMap((page) => parseFeed(text(page), []).map((e) => ({ ...e, place: placeOf(page) }))).sort((a, b) => a.ts - b.ts),
    marks(job) {
      const { follows, told, asleep } = json(own('feed', job)) as { follows?: unknown; told?: unknown; asleep?: { since?: unknown; waits?: unknown } };
      const since = Date.parse(String(asleep?.since ?? ''));
      return {
        follows: texts(follows), told: told && typeof told === 'object' ? Object.keys(told) : [],
        ...(Number.isFinite(since) ? { asleep: { since, waits: String(asleep!.waits ?? '') } } : {}),
      };
    },
    handed(job) {
      const { told, woke } = json(own('news', job));
      return { told: texts(told), woke: Date.parse(String(woke ?? '')) || 0 };
    },
    keep(job, { told, woke }) {
      writeWhole(join(root, own('news', job)), `${JSON.stringify({ told, ...(woke ? { woke: stampOf(woke) } : {}) })}\n`);
    },
    began: () => readBeginnings(text(pages.begun)),
    board: () => readBoard(text(pages.board)).rows,
    allowance: (now) => keptAllowance(root, now),
    week: () => weekOf(settingsOf(root), new Date()),
  };
}

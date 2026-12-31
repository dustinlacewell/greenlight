/** The model that is chosen, beside the accounts; and the lines that were written, in the cache. */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { writeWhole } from '../../../core/store/whole.ts';
import { MODELS, type ShortModel } from '../../shared/short.ts';
import { cacheRoot } from '../media/cache-root.ts';
import { nothingKept, type Kept } from '../model/short.ts';
import { ownFile } from '../own-file.ts';

const json = (path: string): unknown => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return undefined; } };
const put = (path: string, value: unknown): void => { mkdirSync(dirname(path), { recursive: true }); writeWhole(path, `${JSON.stringify(value)}\n`); };

const setting = (root: string) => ownFile(root, 'summaries.json');
export function readModel(root: string): ShortModel {
  const model = (json(setting(root)) as { model?: ShortModel } | undefined)?.model;
  return model && MODELS.includes(model) ? model : 'haiku';
}
export const writeModel = (root: string, model: ShortModel): void => put(setting(root), { model });

const cache = (root: string) => join(cacheRoot(root), 'short-lines.json');
export function readLines(root: string): Kept {
  const kept = json(cache(root)) as Partial<Kept> | undefined;
  return kept?.lines && typeof kept.lines === 'object' ? { lines: kept.lines, day: String(kept.day ?? ''), calls: Number(kept.calls) || 0 } : nothingKept();
}
export const writeLines = (root: string, kept: Kept): void => put(cache(root), kept);

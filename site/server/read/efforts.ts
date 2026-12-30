/** record/efforts: efforts.json, the page of what we work on, and steps.jsonl, one line for each step worth telling. Pure. */
import type { EffortState } from '../../shared/effort.ts';
import { flat, unix, type Read } from '../../../core/formats/text.ts';

export interface RawEffort { id: string; name: string; state: EffortState; now: string; shots: string[]; where: string[]; until?: string }
export interface Step { key: string; ts: number; effort: string; who: string; words: string; files: string[]; state?: EffortState }

const STATES = ['you', 'working', 'next', 'paused', 'done'];
const isState = (s: unknown): s is EffortState => typeof s === 'string' && STATES.includes(s);
const words = (v: unknown): string => (typeof v === 'string' ? flat(v) : '');
const paths = (v: unknown): string[] => (Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string' && !!p && !p.includes('..')) : []);

export function readEfforts(text: string): Read<RawEffort> {
  if (!text.trim()) return { items: [], bad: [] };
  let all: unknown;
  try { all = JSON.parse(text).efforts; } catch { return { items: [], bad: ['efforts.json is not in its shape'] }; }
  const out: Read<RawEffort> = { items: [], bad: [] };
  for (const e of Array.isArray(all) ? all : []) {
    if (!e || typeof e.id !== 'string' || !/^[\w-]+$/.test(e.id) || !isState(e.state) || out.items.some((x) => x.id === e.id)) {
      out.bad.push(`efforts.json: an effort is not in its shape: ${String(e?.id ?? '').slice(0, 40)}`);
      continue;
    }
    out.items.push({ id: e.id, name: words(e.name) || e.id, state: e.state, now: words(e.now), shots: paths(e.shots), where: paths(e.where),
      ...(/^\d\d:\d\d$/.test(e.until) ? { until: e.until } : {}) });
  }
  return out;
}

export function readSteps(text: string): Read<Step> {
  const out: Read<Step> = { items: [], bad: [] };
  unix(text).split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const s = JSON.parse(line);
      const ts = Date.parse(String(s.when).replace(' ', 'T'));
      if (Number.isNaN(ts) || typeof s.effort !== 'string') throw new Error();
      out.items.push({ key: `step:${i}`, ts, effort: s.effort, who: words(s.who) || 'Somebody', words: words(s.words), files: paths(s.files), ...(isState(s.state) ? { state: s.state } : {}) });
    } catch { out.bad.push(`steps.jsonl: line ${i + 1} is not in its shape`); }
  });
  return out;
}

/** "04:05" on the page as the next time the clock stands so, seen from `now`; up to twelve hours ago it is told as gone by. */
export function untilOf(hour: string | undefined, now: number): number | undefined {
  if (!hour) return;
  const at = new Date(now);
  at.setHours(+hour.slice(0, 2), +hour.slice(3), 0, 0);
  const off = at.getTime() - now;
  if (off < -12 * 3_600_000) at.setDate(at.getDate() + 1);
  if (off > 12 * 3_600_000) at.setDate(at.getDate() - 1);
  return at.getTime();
}

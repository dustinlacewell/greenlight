/**
 * What stands in the feed of Home, by days: every thread on the day it began, and what the crew made that day and
 * nobody has put up, told as the story of its piece; in the feed of a department also what it learned. Pure.
 */
import { dayOf, type Beat, type DayLine, type HistoryStories, type LookedBack, type Story } from '../../shared/history.ts';
import { grouped } from '../../shared/grouped.ts';
import type { Thread } from '../../shared/threads.ts';
import { seen } from '../history/stories/steps.ts';

export type Item = { id: string; ts: number } & ({ thread: Thread } | { story: Story; /** its pictures and films that stand in no thread */ made: Beat[] } | { learned: LookedBack });

/** Under it stands what carries no date at all. It comes last. */
export const NO_DATE = '';
const dayOfThread = (t: Thread): string => (t.first.ts > 0 ? dayOf(t.first.ts) : NO_DATE);
export const byDay = (threads: Thread[]): Map<string, Thread[]> => grouped(threads, dayOfThread);

/** The days that hold something, the newest first, from one day on. */
export function daysIn(threads: Map<string, Thread[]>, lines: Pick<DayLine, 'day'>[], from?: string): string[] {
  const all = [...new Set([...threads.keys(), ...lines.map((l) => l.day)])].sort().reverse();
  return from === undefined ? all : all.filter((d) => d <= from);
}

export const filesIn = (threads: Thread[]): ReadonlySet<string> => new Set(threads.flatMap((t) => (t.file ? [t.file] : [])));

/** One day's posts, the newest first. `posted`: the files that stand in a thread, of whatever day. */
export function itemsOf(threads: Thread[], told: Pick<HistoryStories, 'stories' | 'learned'> | undefined, posted: ReadonlySet<string>): Item[] {
  const made = (told?.stories ?? []).flatMap((story): Item[] => {
    const beats = seen(story).filter((b) => !posted.has(b.file!.path));
    return beats.length ? [{ id: `story:${story.id}`, ts: beats[beats.length - 1].ts, story, made: beats }] : [];
  });
  const learned = (told?.learned ?? []).map((back): Item => ({ id: `learned:${back.path}`, ts: back.ts, learned: back }));
  return [...threads.map((thread): Item => ({ id: thread.id, ts: thread.first.ts, thread })), ...made, ...learned].sort((a, b) => b.ts - a.ts);
}

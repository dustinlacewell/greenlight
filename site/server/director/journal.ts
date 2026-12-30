/**
 * What a director from outside does, as its own program writes it down: a line when a call begins and one when it ends
 * (docs/formats/outside.md). Only the page is told of it, in the same steps as those of Claude Code; the file itself is
 * never copied, for its commands can hold something private.
 */
import { statSync } from 'node:fs';
import { isGroup, jsonOf } from '../../../core/formats/json.ts';
import { linesAfter } from '../base/lines-after.ts';
import { jobOf, unnamed, type MakersOutside } from './makers-outside.ts';
import { masked } from './mask.ts';
import { doing } from './in-words.ts';
import type { Heard } from './runner.ts';

/** `ok`: the call itself went well; what the command said of itself is not known. */
export type Noted = { is: 'start'; id: string; at: number; tool: string; summary: string } | { is: 'end'; id: string; at: number; ok: boolean; error: string };
export type Began = Extract<Noted, { is: 'start' }>;

/** Lines that are none, or not whole, are left out. Pure. */
export const notedIn = (text: string): Noted[] => text.split('\n').flatMap((line): Noted[] => {
  const v = line.trim() ? jsonOf(line) : undefined;
  if (!isGroup(v) || typeof v.id !== 'string') return [];
  // The page names a step in an address.
  const [id, at] = [`j-${v.id.replace(/[^\w-]/g, '').slice(0, 90)}`, Date.parse(String(v.at))];
  if (Number.isNaN(at)) return [];
  if (v.phase === 'start') return [{ is: 'start', id, at, tool: String(v.tool ?? ''), summary: String(v.summary ?? '') }];
  return v.phase === 'end' ? [{ is: 'end', id, at, ok: v.ok !== false, error: typeof v.error === 'string' ? v.error : '' }] : [];
});

/** The names its tools can have, by what Claude Code calls the same thing, and what the summary is there. */
const TOOLS: Record<string, [tool: string, summary: string]> = {
  run_command: ['Bash', 'command'], Bash: ['Bash', 'command'], PowerShell: ['PowerShell', 'command'],
  read_file: ['Read', 'file_path'], Read: ['Read', 'file_path'], write_file: ['Write', 'file_path'], Write: ['Write', 'file_path'], edit_file: ['Edit', 'file_path'], Edit: ['Edit', 'file_path'],
  find_files: ['Glob', 'pattern'], Glob: ['Glob', 'pattern'], search_text: ['Grep', 'pattern'], Grep: ['Grep', 'pattern'],
  read_command: ['BashOutput', 'id'], stop_command: ['KillShell', 'id'],
};
/** It asks what a command says that began earlier: that alone is no new work. */
const LOOKS_ON = 'read_command';
/** The talk with this site stands on the page already. */
const TALKS = ['read_notes', 'post_message'];

/** `node …/command/main.ts` is our command under another name. */
export const named = (command: string): string => command.replace(/\bnode(?:\.exe)?["']?\s+["']?[^\s"']*command[\\/]main\.ts["']?/g, 'greenlight');
export const isTalk = ({ tool, summary }: Pick<Began, 'tool' | 'summary'>): boolean => TALKS.includes(tool) || (TOOLS[tool]?.[1] === 'command' && /\bgreenlight(?:\.exe)?["']?\s+talk\b/.test(named(summary)));

/** The maker whose command it is; missing: the director's own. */
const makerOf = ({ tool, summary }: Began): string | undefined => (TOOLS[tool]?.[1] === 'command' ? jobOf(named(summary)) : undefined);

/** It says itself that it is the director's. */
const isDirectors = ({ summary }: Began): boolean => /\bGREENLIGHT_ME["']?\s*[=:]\s*["']?director\b/.test(summary);

/** So long is a summary at most. Where it was cut, its last word may be half a key, which nothing would know for one. */
const CUT = 400;
const shown = (summary: string): string => masked(summary.length >= CUT ? summary.replace(/\S*$/, '…') : summary);
export function stepOf(one: Began): Extract<Heard, { is: 'does' }> {
  const { id, tool, summary } = one;
  const [words, by] = [shown(summary), makerOf(one)];
  const [as, key] = TOOLS[tool] ?? [tool || 'a tool', 'summary'];
  return { is: 'does', id, tool: as, input: { [key]: words, ...(key === 'command' ? { description: unnamed(named(words)) } : {}) }, ...(by ? { by } : {}) };
}

/** A start that never got its end, for the bridge fell: over when another one begins so much later. */
const FALLEN = 10 * 60_000;
/** Between two calls it thinks: so long after the last one it still counts as at work. */
export const CALM = 2 * 60_000;
/** So much of its end is read at the start, for the makers that work already. */
const BEFORE = 200_000;

/** Follows the file from where it ends now. It may not be there yet, and may be cut or begun anew at any time. `root`: of the production */
export function journalAt(path: string, { root, makers, now = Date.now }: { root: string; makers: MakersOutside; now?: () => number }) {
  const open = new Map<string, Began & { by?: string }>();
  const own = () => [...open.values()].filter((one) => !one.by);
  const { size: long = 0, ino } = statSync(path, { throwIfNoEntry: false }) ?? {};
  const before = linesAfter(path, Math.max(0, long - BEFORE));
  let [at, which, newest] = [before.at, ino, 0];
  let last = { began: 0, over: 0 };

  /** A call without a name is told by the places in it. */
  function stepBy(one: Began): ReturnType<typeof stepOf> {
    const step = stepOf(one);
    const by = step.by ?? (isDirectors(one) ? undefined : makers.ofPlace(one.summary));
    return by ? { ...step, by } : step;
  }
  const begins = (one: Began, { tool, input, by }: ReturnType<typeof stepOf>): void => { if (by) makers.begins(by, one.at, doing(tool, input, root)); };
  for (const one of notedIn(before.text)) {
    newest = Math.max(newest, one.at);
    if (one.is === 'start' && !isTalk(one)) begins(one, stepBy(one));
  }

  function added(): Noted[] {
    const { size, ino } = statSync(path, { throwIfNoEntry: false }) ?? {};
    if (size === undefined || (size === at && ino === which)) return [];
    const other = which !== undefined && ino !== which;
    const { text, at: to, anew } = linesAfter(path, other ? 0 : at);
    [at, which] = [to, ino];
    // A file that was cut can hold what was told already.
    const known = newest;
    const all = notedIn(text).filter((one) => !(anew || other) || one.at > known);
    for (const one of all) newest = Math.max(newest, one.at);
    return all;
  }
  return {
    /** What was noted since the last look, without the talk with us. `rested`: when its last turn ended, if none is open. */
    news(rested?: number): Heard[] {
      const heard: Heard[] = [];
      const end = (id: string, wrong: boolean, text: string) => { open.delete(id); heard.push({ is: 'did', id, wrong, text }); };
      for (const one of added()) {
        if (one.is === 'end') {
          const begun = open.get(one.id);
          if (!begun) continue;
          end(one.id, !one.ok, one.error);
          if (begun.by) { makers.ends(begun.by, one.at); continue; }
          last.over = one.at;
          if (!own().length) heard.push({ is: 'thinks' });
          continue;
        }
        for (const before of open.values()) if (one.at - before.at >= FALLEN) end(before.id, false, '(No answer came.)');
        if (isTalk(one)) continue;
        const step = stepBy(one);
        if (!step.by && rested !== undefined && (one.at <= rested || (one.tool === LOOKS_ON && !this.works(rested)))) continue;
        open.set(one.id, { ...one, by: step.by });
        begins(one, step);
        if (!step.by) last.began = one.at;
        heard.push(step);
      }
      return heard;
    },
    /** When its program last noted anything. */
    heardAt: (): number => newest,
    /** Something it began itself after `rested` still runs, or ended a moment ago. */
    works(rested: number): boolean {
      if (last.began <= rested) return false;
      return own().some((one) => one.at > rested && now() - one.at < FALLEN) || now() - Math.max(last.over, last.began) < CALM;
    },
  };
}

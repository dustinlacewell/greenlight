/** The versions of a shot that the patron saw, each with their mark and words. What is there where nothing else is. */
import { DIR } from '../../shared/folders.ts';
import { expand } from '../media/files.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { spread } from '../model/made-sheet.ts';
import { hourOf } from '../model/made-talks.ts';
import { clip } from '../model/made-words.ts';
import type { MadeFrame, MadePic, MadeVersion, MadeVersions } from '../model/made-types.ts';
import { verdicts } from './made-shot.ts';
import { readSent } from './sent.ts';
import { read } from './studio-disk.ts';

/** A line with no quote is a director's report, not their words: it still wears its date. */
const ownWords = (words: string | undefined): string | undefined => (words && !/\(\d{4}-\d\d-\d\d/.test(words) ? clip(words, 600) : undefined);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (ms: number) => `${new Date(ms).getDate()} ${MONTHS[new Date(ms).getMonth()]}`;

/** More drafts than this are spread thin. */
const MOST = 24;

export function versions(root: string, where: string[]): MadeVersions | undefined {
  const all = new Map(where.flatMap((w) => expand(root, w, (n) => ['image', 'video'].includes(kindOf(n) ?? ''))).map((f) => [f.path, f.mtime]));
  if (!all.size) return;
  const sent = new Set(readSent(read(root, `${DIR.verdicts}/sent.md`) ?? '').items.map((s) => s.file));
  const said = verdicts(root).filter((v) => v.file).sort((a, b) => a.ts - b.ts);
  const theirs = new Map(said.map((v) => [v.file!, v]));
  const picOf = (path: string): MadePic => ({ path, mtime: all.get(path)!, ...(kindOf(path) === 'video' ? { film: true } : {}) });
  const files = [...all.keys()].sort((a, b) => all.get(a)! - all.get(b)!);
  const seen = files.filter((f) => sent.has(f) || theirs.has(f));
  if (!seen.length) return;
  // Over more than one day an hour alone would mislead.
  const manyDays = new Set(seen.map((f) => day(all.get(f)!))).size > 1;
  const when = (f: string) => `${manyDays ? `${day(all.get(f)!)} ` : ''}${hourOf(all.get(f)!)}`;
  const steps: MadeVersion[] = seen.map((f) => ({
    pic: picOf(f), hour: when(f), mark: theirs.get(f)?.grade,
    words: ownWords(theirs.get(f)?.words),
  }));
  const shown = new Set(steps.map((s) => s.pic.path));
  const kept = new Set([...shown, ...spread(files.filter((f) => !shown.has(f)), Math.max(2, MOST - shown.size))]);
  const strip: MadeFrame[] = files.filter((f) => kept.has(f)).map((f) => ({ pic: picOf(f), hour: hourOf(all.get(f)!) }));
  return { steps, strip };
}

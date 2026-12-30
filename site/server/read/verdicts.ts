import { picturesIn } from '../../../core/formats/marks.ts';
import type { Read } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';
import { blocks, isGrade, verdictOf, type Grade, type Verdict as Entry } from '../../../core/formats/verdicts.ts';
import type { Came } from '../../shared/types.ts';

export interface Verdict {
  kind: string;
  title: string;
  file?: string;
  words: string;
  pictures?: string[];
  grade?: Grade;
  about: string;
  ts: number;
  when: string;
  came?: Came;
  /** typed here by them: it can be gone on with */
  typed?: boolean;
  finished?: string;
  writing?: boolean;
}
/** Their own words, typed into this site or an earlier form of it. */
export const TYPED = /typed in the \w+/;

/** "words (2026-12-26 18:42)": the line in which the crew answers. One written by hand may have no time. */
function cameOf(line: string): Came | undefined {
  const m = /^(.*?)\s*\((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(line.trim());
  const words = (m ? m[1] : line).trim();
  return words ? { words, ts: m ? stamp(m[2]) : 0 } : undefined;
}

/** What a reader sees of their words, and what stands beside them. A line without quotes is a director's report of what they said; `""` is a grade pressed with nothing said. */
function saidOf({ said, words, at, where }: Entry): { words: string; beside: string } {
  if (words || at) return { words, beside: `(${at}; ${where})` };
  const quoted = [...said.matchAll(/"([^"]+)"/g)].map((m) => m[1]).join('  ');
  return { words: quoted || (said.startsWith('""') ? '' : said), beside: said.replace(/"[^"]*"/g, '') };
}

/** One page of verdicts as the site shows it. The date is the first one beside their words. */
export function readVerdictPage(kind: string, text: string): Read<Verdict> {
  const out: Read<Verdict> = { items: [], bad: [] };
  for (const block of blocks(text)) {
    const v = verdictOf(block);
    const { words, beside } = v ? saidOf(v) : { words: '', beside: '' };
    if (!v || (!words && !v.grade)) {
      out.bad.push(`${kind}.md: "${block.slice(3).split('\n')[0].slice(0, 50)}" has no words and no verdict`);
      continue;
    }
    const date = /\d{4}-\d\d-\d\d(?: \d\d:\d\d)?/.exec(beside)?.[0] ?? '';
    out.items.push({
      kind, title: v.title, file: v.file || undefined, words, about: v.about.join(', '), ts: date ? stamp(date) : 0, when: date,
      typed: (TYPED.test(beside) && v.said.startsWith('"')) || undefined,
      finished: /; finished ([\d: -]+?)(?=[;)])/.exec(beside)?.[1], writing: /; still writing(?=[;)])/.test(beside) || undefined,
      grade: isGrade(v.grade) ? v.grade : undefined, pictures: picturesIn(v.pictures), came: cameOf(v.cameOfIt),
    });
  }
  return out;
}

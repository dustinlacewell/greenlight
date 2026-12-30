import { frontMatter } from '../../../core/formats/pages.ts';
import { stamp } from '../../../core/formats/times.ts';
import { type Read } from '../../../core/formats/text.ts';
import { picturesIn } from '../../shared/pictures.ts';
import type { Came, Grade } from '../../shared/types.ts';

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
const GRADES = ['loved', 'liked', 'mixed', 'refused'];

/** "words (2026-12-26 18:42)": the line in which the crew answers. One written by hand may have no time. */
function cameOf(line = ''): Came | undefined {
  const m = /^(.*?)\s*\((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(line.trim());
  const words = (m ? m[1] : line).trim();
  return words ? { words, ts: m ? stamp(m[2]) : 0 } : undefined;
}

/** One page of verdicts: entries under "## title". The date is the first one beside their words. */
export function readVerdictPage(kind: string, text: string): Read<Verdict> {
  const out: Read<Verdict> = { items: [], bad: [] };
  for (const block of frontMatter(text).body.split(/^## /m).slice(1)) {
    const [title = '', ...rest] = block.split('\n');
    const fields: Record<string, string> = {};
    for (const line of rest) {
      const m = /^- \*\*([^:*]+):\*\* (.*)$/.exec(line);
      if (m) fields[m[1]] = m[2];
    }
    const said = fields['words'] ?? '';
    const words = [...said.matchAll(/"([^"]+)"/g)].map((m) => m[1]).join('  ');
    const grade = (fields['verdict'] ?? '').split(/\s/)[0].replace(/[.,;]/g, '');
    if (!words && !grade) {
      out.bad.push(`${kind}.md: "${title.slice(0, 50)}" has no words and no verdict`);
      continue;
    }
    const date = /\d{4}-\d\d-\d\d(?: \d\d:\d\d)?/.exec(said.replace(/"[^"]*"/g, ''))?.[0] ?? '';
    const note = said.replace(/"[^"]*"/g, '');
    out.items.push({
      kind,
      typed: TYPED.test(note) && said.startsWith('"') || undefined,
      finished: /; finished ([\d: -]+?)(?=[;)])/.exec(note)?.[1],
      writing: /; still writing(?=[;)])/.test(note) || undefined,
      title: title.trim(),
      file: /^`([^`]+)`/.exec(fields['the work'] ?? '')?.[1],
      // `""` is a grade pressed with nothing said; a line without quotes is a director's report of what they said.
      words: words || (said.startsWith('""') ? '' : said),
      grade: GRADES.includes(grade) ? (grade as Grade) : undefined,
      pictures: picturesIn(fields['pictures']),
      about: fields['about'] ?? '',
      ts: date ? stamp(date) : 0,
      when: date,
      came: cameOf(fields['what came of it']),
    });
  }
  return out;
}


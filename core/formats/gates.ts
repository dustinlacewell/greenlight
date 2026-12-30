/** The gates: questions a director answers in writing (docs/formats/gates.md). Pure. */
import { frontMatter } from './pages.ts';
import { unix, type Read } from './text.ts';

/** `gate`: a word from the list of gates. `name`: a job, a file, or an hour. `answers`: as the questions are numbered. */
export interface Gate { at: string; gate: string; name: string; isOpen: boolean; answers: string[] }

/** Newest first. */
export function readGates(page: string): Read<Gate> {
  const out: Read<Gate> = { items: [], bad: [] };
  for (const block of frontMatter(page).body.split(/^## /m).slice(1)) {
    const [head = '', ...rest] = block.split('\n');
    const m = /^((?:\d{4}-)?\d\d-\d\d \d\d:\d\d) \| ([\w-]+) \| ([^\n]+) \| (\w+)\s*$/.exec(head);
    if (m) out.items.push({ at: m[1], gate: m[2], name: m[3].trim(), isOpen: m[4] === 'open', answers: rest.flatMap((l) => /^\d+\. ([^\n]*)$/.exec(l)?.[1] ?? []) });
    else out.bad.push(`gates.md: a gate is not in its shape: ${head.slice(0, 60)}`);
  }
  return out;
}
/** The newest entry for a gate and a name counts; without a name, for any. */
export const newestGate = (page: string, gate: string, name?: string): Gate | undefined =>
  readGates(page).items.find((g) => g.gate === gate && (name === undefined || g.name === name));

/** An answer that begins with `NO:` shuts the gate: the numbers of those. */
export const shutAt = (answers: string[]): number[] => answers.flatMap((words, k) => (words.toUpperCase().startsWith('NO:') ? [k + 1] : []));
export const gateText = ({ at, gate, name, answers }: Omit<Gate, 'isOpen'>): string =>
  `## ${at} | ${gate} | ${name} | ${shutAt(answers).length ? 'shut' : 'open'}\n${answers.map((words, k) => `${k + 1}. ${words}\n`).join('')}`;

/** The questions of each gate, from the page of checklists: numbered lines under `## GATE`. */
export function gateQuestions(page: string): Map<string, string[]> {
  const lists = unix(page).split(/^## /m).slice(1).map((block) => {
    const [name, ...lines] = block.split('\n');
    return [name, lines.flatMap((l) => /^\d+\. ([^\n]+)$/.exec(l)?.[1] ?? [])] as const;
  });
  return new Map(lists.filter(([name, asked]) => /^[\w-]+$/.test(name) && asked.length));
}

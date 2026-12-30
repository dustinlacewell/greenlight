/** Everything that waits for an answer of the crew, from three kinds of pages, in one shape. */
import { join } from 'node:path';
import { answeredLine, askedOf, changedFiles, isAnswer, openLines as openIn } from '../core/formats/lookbacks.ts';
import { answered, notes, waits } from '../core/formats/notes.ts';
import { clockText } from '../core/formats/times.ts';
import { blocks, verdictOf, withCame, workOf } from '../core/formats/verdicts.ts';
import { at, counts, departmentNames, page, pageNamed, verdictPages, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { signOf } from '../core/rules/signs.ts';
import { matching, mtime } from '../core/store/files.ts';
import { changePage, TEXT } from '../core/store/page.ts';
import type { Desk } from './command.ts';

type At = Pick<Desk, 'production' | 'now'>;
export interface Open { kind: 'note' | 'verdict' | 'asked'; sign: string; text: string; close(words: string): Promise<unknown> }
export const lineOf = (o: Open): string => `${o.sign}  ${o.kind}: ${o.text}`;

export const openLines = (desk: At): Open[] => [...ofNotes(desk), ...ofVerdicts(desk), ...ofDepartments(desk)];

const replaceLine = (path: string, old: string, by: string): Promise<string> => changePage(path, TEXT, (text) => {
  if (!text.includes(old)) throw new Refused('The line changed in the meantime. Look again: greenlight answer');
  return text.replace(old, () => by);
});

function ofNotes({ production: p, now }: At): Open[] {
  return notes(page(p, p.pages.notes)).filter(waits).map((n) => ({
    kind: 'note', sign: signOf(n.line), text: `${n.about}: ${n.words} (${n.at})`,
    close: (words) => replaceLine(at(p, p.pages.notes), n.line, answered(n.line, words, clockText(now()))),
  }));
}

function ofVerdicts({ production: p, now }: At): Open[] {
  return verdictPages(p).flatMap(({ page: name }) => blocks(page(p, name)).flatMap((block): Open[] => {
    const v = verdictOf(block);
    if (!v || v.cameOfIt || !counts(p, v.at, now())) return [];
    return [{
      kind: 'verdict', sign: signOf(block), text: `${v.grade} "${v.words}" ${workOf(v)} (${v.at})`,
      close: (words) => changePage(at(p, name), TEXT, (text) => withCame(text, block, words, clockText(now()))),
    }];
  }));
}

function ofDepartments({ production: p }: At): Open[] {
  return askedOfDepartments(p).map(({ line, job, path }) => ({
    kind: 'asked', sign: signOf(line), text: `${line.slice(6)} (${job})`,
    close: async (words) => {
      if (!isAnswer(words)) throw new Refused('Begin with one of: "changed: FILE", "refused: why", "waits: on whom", "let go: why"');
      if (words.startsWith('changed:') && !changedFiles(words).some((f) => pageNamed(p, f))) throw new Refused(`There is no such file: ${words.slice(9)}`);
      return replaceLine(path, line, answeredLine(line, words));
    },
  }));
}

/** What look-backs ask of these departments, newest page first. `job`: who asks. */
export function askedOfDepartments(p: Production, of: readonly string[] = departmentNames(p)): { line: string; job: string; path: string }[] {
  const folder = at(p, p.pages.lookbacks);
  const all = departmentNames(p);
  const pages = matching(folder, '*.md').map((file) => ({ file, path: join(folder, file) })).sort((a, b) => mtime(b.path) - mtime(a.path));
  return pages.flatMap(({ file, path }) => openIn(page(p, `${p.pages.lookbacks}/${file}`), all)
    .filter((line) => askedOf(line, all).some((d) => of.includes(d))).map((line) => ({ line, job: file.slice(0, -3), path })));
}

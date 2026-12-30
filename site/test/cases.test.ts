/** The cases of ../cases: the same pages are read here by the site and by the command in tests/test_cases.py. */
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { readBoard } from '../server/read/board.ts';
import { readNotes } from '../server/read/notes.ts';
import { readVerdictPage } from '../server/read/verdicts.ts';
import { appendLine } from '../../core/store/append.ts';
import { decides, inWords } from '../../core/formats/answers.ts';
import { parseFeed } from '../shared/feed.ts';

const CASES = join(import.meta.dirname, '../../cases');
const listed = (name: string): any[] => JSON.parse(readFileSync(join(CASES, `${name}.json`), 'utf8'));
const made: string[] = [];
const folder = (): string => {
  const at = mkdtempSync(join(tmpdir(), 'greenlight-cases-'));
  made.push(at);
  return at;
};
afterAll(() => made.forEach((at) => rmSync(at, { recursive: true, force: true })));

const READS: Record<string, (page: string) => unknown[]> = {
  board: (page) => readBoard(page).rows.map((r) => ({ place: r.scene, who: r.who, runs: !r.closed })),
  notes: (page) => readNotes(page).items.map((n) => ({ about: n.id, open: !n.answer, answersChoice: decides(n.words) || inWords(n.words), files: n.files ?? (n.file ? [n.file] : []) })),
  verdicts: (page) => readVerdictPage('harbour', page).items.map((v) => ({ title: v.title, file: v.file ?? '', grade: v.grade ?? '', words: v.words })),
};

describe.each(Object.entries(READS))('one page: %s', (name, read) => {
  it.each(listed(name))('$why', ({ page, read: expected }) => expect(read(page)).toEqual(expected));
});

describe('a line added to a page', () => {
  it.each(listed('feed-append'))('$why', ({ before, add, ids }) => {
    const page = join(folder(), 'feed.jsonl');
    writeFileSync(page, before);
    appendLine(page, add);
    expect(parseFeed(readFileSync(page, 'utf8'), []).map((e) => e.id)).toEqual(ids);
  });
});

/** What the pages lay before them to judge: the films shown that still wait, and the options of each open choice. */
function judged(root: string) {
  const film = assemble(root);
  const open = new Set(film.waiting.flatMap((w) => (w.type === 'choice' ? [w.thing!] : [])));
  const waiting = [...film.waiting.flatMap((w) => (w.type === 'showing' ? [w.file!] : [])),
    ...film.choices.filter((c) => open.has(c.thing)).flatMap((c) => c.options.map((o) => o.media.path))];
  return { waiting: waiting.sort(), answered: film.choices.filter((c) => !open.has(c.thing)).map((c) => c.thing).sort() };
}

describe('over several pages', () => {
  it.each(readdirSync(join(CASES, 'waiting')))('%s', (name) => {
    const root = folder();
    cpSync(join(CASES, 'waiting', name), root, { recursive: true });
    const { waiting, answered } = JSON.parse(readFileSync(join(root, 'expected.json'), 'utf8'));
    expect(judged(root)).toEqual({ waiting, answered });
  });
});

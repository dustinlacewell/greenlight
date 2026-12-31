/** The shared craft, the template and the docs: every page has its head, and every link leads somewhere. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SENTENCES } from '../../command/list.ts';
import { faults } from '../../core/formats/pages.ts';
import { filesBelow } from '../../core/store/files.ts';

const TOP = resolve(import.meta.dirname, '../..');
const COMMANDS = new Set([...SENTENCES.keys(), 'help']);
const LINK = /\]\((?!https?:|#)([^)#\s]+)/g;

const markdown = (folder: string): string[] => filesBelow(join(TOP, folder)).filter((name) => name.endsWith('.md')).map((name) => `${folder}/${name}`);
const ROOT = readdirSync(TOP).filter((name) => name.endsWith('.md'));
const text = (page: string): string => readFileSync(join(TOP, page), 'utf8');
const craft = markdown('craft');
const departments = readdirSync(join(TOP, 'craft'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);

it('every craft page says what it is', () => {
  expect(craft.length).toBeGreaterThan(60);
  expect(craft.flatMap((page) => faults(text(page)).map((fault) => `${page} ${fault}`))).toEqual([]);
});

describe('every department is whole', () => {
  it.each(departments)('%s', (department) => {
    const of = (name: string) => join(TOP, 'craft', department, name);
    expect(['department.md', 'exam.md', 'exam-answers.md'].filter((name) => !existsSync(of(name)))).toEqual([]);
    expect(readdirSync(of('handbook')).filter((n) => n.endsWith('.md')).length).toBeGreaterThanOrEqual(3);
    expect(readdirSync(of('checks')).filter((n) => n.endsWith('.md')).length).toBeGreaterThan(0);
  });
});

it('every link leads somewhere', () => {
  const lost = [...craft, ...markdown('docs'), ...ROOT].flatMap((page) =>
    [...text(page).replace(/```[^]*?```/g, '').matchAll(LINK)].filter(([, to]) => !existsSync(join(TOP, dirname(page), to))).map(([, to]) => `${page}: ${to}`));
  expect(lost).toEqual([]);
});

it('every command that a page names exists', () => {
  // proposals speak of commands that are not built
  const pages = [...craft, ...markdown('docs'), ...markdown('template'), ...ROOT].filter((page) => !page.split('/').includes('future-work'));
  const unknown = pages.flatMap((page) => [...text(page).matchAll(/`greenlight ([a-z-]+)/g)].filter(([, name]) => !COMMANDS.has(name)).map(([, name]) => `${page}: ${name}`));
  expect(unknown).toEqual([]);
});

import { expect, it } from 'vitest';
import { aroundArea } from '../../../core/formats/way.ts';
import { cutAtSection, fitted, shortened } from '../../../core/rules/handover.ts';
import { bestParts, elementsFor, names, partsNamed, rowsNear, taskOf } from '../../../core/rules/materials.ts';

const long = (name: string, signs: number) => ({ title: name, text: 'mud '.repeat(signs / 4).trim(), cut: { weight: 1, rest: `${name}.md` } });

it('leaves what is short whole and cuts only the longest', () => {
  const text = fitted([{ title: 'Fixed', text: 'as it is' }, long('short', 400), long('huge', 9000)], 3000);
  expect(text.length).toBeLessThanOrEqual(3000);
  expect(text.length).toBeGreaterThan(2800);
  expect(text).toContain('as it is');
  expect(text).not.toContain('The rest: short.md');
  expect(text).toContain('The rest: huge.md');
});

it('cuts nothing where all of it fits', () => {
  expect(fitted([long('a', 400), long('b', 400)], 5000)).not.toContain('Cut here');
});

it('cuts before a heading, and names those that are left out', () => {
  const text = `# Tide\n\n${'low '.repeat(100)}\n## Fog\n\n${'high '.repeat(100)}\n## Rope\n\nend`;
  const cut = cutAtSection(text, 800, 'tide.md');
  expect(cut).toMatch(/low\n\[Cut here\. The rest: tide\.md\. It tells of: Fog; Rope\]$/);
  expect(cut).not.toContain('high');
});

it('shortens behind a word', () => {
  expect(shortened('a wet rope that creaks', 16)).toBe('a wet rope ...');
  expect(shortened('a wet rope', 16)).toBe('a wet rope');
});

it('knows a task by its name and by what was said of it', () => {
  expect(taskOf('wet-rope', undefined, ' it creaks ', '')).toBe('wet rope. it creaks');
  expect(names('the two boats at the quay', 'two-boats')).toBe(true);
  expect(names('two men in boats', 'two-boats')).toBe(false);
});

it('reads the parts of the stock a program names, however it writes the path', () => {
  const program = "sys.path.insert(0, ROOT / 'stock' / 'tool' / 'tide-clock')\nimport 'studio/stock/sound/wet-rope/pull.py'\nx = 'livestock/tool/none'";
  expect(partsNamed(program, 'stock').sort()).toEqual(['sound/wet-rope', 'tool/tide-clock']);
});

it('puts a part that many programs near by call among those the words found', () => {
  const found = new Map([['rope', 10], ['fog', 4], ['bell', 3], ['clock', 1]]);
  expect(bestParts(found, new Map(), new Map([['clock', 90], ['bell', 1]]), 2)).toEqual(['rope', 'clock']);
  expect(bestParts(found, new Map(), new Map(), 2)).toEqual(['rope', 'fog']);
});

it('finds elements that share more than one word with the task', () => {
  const of = (id: string, line: string) => ({ id, name: id, line, where: [] });
  expect(elementsFor('the wet rope creaks', [of('a', 'a rope that is wet'), of('b', 'a dry rope'), of('c', 'fog')], 3).map((e) => e.id)).toEqual(['a']);
});

it('tells the order of the film only as far as this area goes', () => {
  const work = '# The work\n\nThe sea goes out.\n\n1. harbour: a\n2. market: b\n3. lighthouse: c\n4. sea: d\n';
  expect(aroundArea(work, 'harbour')).toBe('# The work\n\nThe sea goes out.\n\n1. harbour: a\n2. market: b\n');
  expect(aroundArea(work, '-')).toBe(work);
});

it('tells the rows of a long table that are nearest to the task, and where the others stand', () => {
  const page = '# Won\n\n| picture | what |\n|---|---|\n| a | mud at low tide |\n| b | fog on the quay |\n| c | a wet rope that creaks |\n\nEnd.\n';
  const near = rowsNear(page, 'a rope that is wet', 2, 'won.md');
  expect(near).toBe('# Won\n\n| picture | what |\n|---|---|\n| a | mud at low tide |\n| c | a wet rope that creaks |\n\n[Other rows, 1: won.md]\n\nEnd.\n');
  expect(rowsNear(page, 'a rope that is wet', 3, 'won.md')).toBe(page);
});

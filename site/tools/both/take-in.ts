import { craftPages } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const JSON_FAULT = 'the words for what is wrong with the JSON are those of the language';

const good = '---\nwhat: how ropes go tight\nstate: argued\nbasis: seen\nfrom: a kit\n---\n# Ropes\n';

const runs: Runs = (p) => {
  const laid: Record<string, string> = {};
  /** A kit lies beside the production in its folder; what was laid for it before is laid again. */
  const kit = (name: string, given: unknown, files: Record<string, string> = {}): Record<string, string> => Object.assign(laid, {
    [`${name}/kit.json`]: typeof given === 'string' ? given : JSON.stringify(given), ...Object.fromEntries(Object.entries(files).map(([path, text]) => [`${name}/${path}`, text])),
  }) && { ...laid };
  const files = {
    'parts/rope/card.md': '# The rope\r\n', 'parts/rope/rope.bin': 'bytes\0\r\nmore', 'parts/rope/.hidden': 'x', 'parts/rope/__pycache__/a.pyc': 'x', 'parts/rope/notes.tmp': 'x',
    'parts/Boat.py': 'print(1)\n', 'parts/ü/ö b.txt': 'umlaut 🙂', 'guides/ropes.md': good, 'guides/bare.md': '# no head\n', 'guides/lost.md': good,
  };
  const full = { name: 'harbour-kit', what: 'ropes  and\n boats', version: 2, stock: ['parts/'], departments: { sound: ['guides/ropes.md', 'guides/bare.md'], puppets: ['guides/lost.md'] }, not: ['*.tmp'], next: 'greenlight find "rope"' };
  const shared = [...craftPages(p, 'sound', 'handbook').keys()][0] ?? 'none.md';
  const take = (name: string, look = false): Run['typed'] => ['take-in', name, ...(look ? ['--look'] : [])];
  const list = `${p.paths.stock}/kits/harbour-kit.json`;
  const refused = (given: unknown, more: Record<string, string> = {}): Run => ({ typed: take('bad'), before: kit('bad', given, more) });
  return [
    { typed: ['take-in'] },
    { typed: ['take-in', 'a', 'b'] },
    { typed: take('no-kit') },
    { typed: take('studio') },
    { typed: take('greenlight.json') },
    { typed: take('one', true), before: kit('one', full, files) },
    { typed: take('one') },
    { typed: take('one') },
    { typed: take('one/', true) },
    // the production changes one file and keeps its own of another; the kit moves on
    {
      typed: take('two', true),
      before: {
        ...kit('two', { ...full, version: '3', departments: { sound: ['guides/ropes.md'] }, next: '' }, { 'parts/rope/card.md': '# The rope, better\n', 'parts/Boat.py': 'print(2)\n', 'parts/new.txt': 'new' }),
        'studio/stock/rope/card.md': '# My rope\n',
      },
    },
    { typed: take('two') },
    { typed: take('one') },
    { typed: take('two') },
    { typed: take('one'), before: { [list]: '{"files": ' } },
    { typed: take('one'), before: { [list]: '{"files": {"../x": "1"}}' } },
    { typed: take('one'), before: { [list]: '[]' } },
    { typed: take('one', true), before: { [list]: '' } },
    { typed: take('one'), before: { [list]: '{"version": "1", "files": {"stock/gone.bin": "abc", "stock/old/name.txt": "def"}}', 'studio/stock/old/name.txt': 'still here' } },
    { typed: take('three'), before: kit('three', { name: 'three', departments: { sound: ['x/' + shared] } }, { [`x/${shared}`]: good }) },
    { typed: take('four'), before: { ...kit('four', { name: 'four', stock: ['a'] }, { 'a/b/c.txt': 'c' }), 'studio/stock/a/b': 'a file where a folder shall be' } },
    { typed: take('five'), before: { ...kit('five', { name: 'five', stock: ['a'], departments: [] , not: {}}, { 'a/b.txt': 'b' }), 'studio/stock/a/b.txt': 'b' } },
    { ...refused('{'), wanted: { stderr: JSON_FAULT } },
    { ...refused('nonsense'), wanted: { stderr: JSON_FAULT } },
    refused([1]),
    refused({ name: 'Bad Name', stock: ['a'] }),
    refused({ name: 'con', stock: ['a'] }),
    refused({ stock: ['a'] }),
    refused({ name: 'x' }),
    refused({ name: 'x', departments: ['a'] }),
    refused({ name: 'x', stock: 'a' }),
    refused({ name: 'x', stock: [''] }),
    refused({ name: 'x', stock: ['../a'] }),
    refused({ name: 'x', stock: ['C:/a'] }),
    refused({ name: 'x', stock: ['a\\b'] }),
    refused({ name: 'x', stock: ['a\u200bb‮'] }),
    refused({ name: 'x', stock: ['a./b'] }),
    refused({ name: 'x', stock: ['Kits/a'] }),
    refused({ name: 'x', departments: { 'So und': ['a.md'] } }),
    refused({ name: 'x', departments: { sound: ['a.txt'] } }),
    refused({ name: 'x', stock: ['missing'] }),
    refused({ name: 'x', stock: ['a'], not: ['*'] }, { 'a/b': 'b' }),
    refused({ name: 'x', departments: { sound: ['a/same.md', 'b/same.md'] } }, { 'a/same.md': good, 'b/same.md': good }),
    { typed: take('mark'), before: kit('mark', `﻿{\r\n"name": "mark", "stock": ["a", "a/b.txt"], "version": null}\r\n`, { 'a/b.txt': 'b' }) },
  ];
};
export default runs;

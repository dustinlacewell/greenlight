import { describe, expect, it } from 'vitest';
import { withSetting } from '../../../core/formats/settings.ts';
import { MOST, readShelf } from '../../../core/formats/shelf.ts';
import { leakFinder } from '../../../core/rules/offer.ts';
import { keptByCard, newsOf, since } from '../../../core/rules/peers.ts';

const MARK = '802425d3c22c';
const file = (path: string, more: object = {}) => ({ path, size: 1, mark: MARK, ...more });
const shelf = (...paths: string[]) => ({ files: paths.map((path) => file(path)), changelog: [] });

describe('a foreign shelf', () => {
  it.each([
    'stock/../vision/x.md', '../x', '/etc/x', 'C:/x', 'stock\\x', 'vision/the-work.md', 'stock', 'stock/kits/peer-b.json', 'stock/KITS/x.json', 'stock/a/nul.md', 'stock/a/x.', 'stock/.git/x', 'stock/a\u001b[2J',
    'departments/sound/journal.md', 'departments/production/open/gates.md', 'departments/sound/exam.md', 'departments/sound/checks/exam/answers.md', 'departments/Sound/handbook/a.md',
  ])('is refused whole for the path %j', (path) => {
    expect(() => readShelf(shelf('stock/sound/rope/card.md', path))).toThrow(/^its shelf /);
  });

  it.each([
    ['one file twice', shelf('stock/a/x.md', 'stock/A/X.md')],
    ['as a file and as a folder', shelf('stock/a', 'stock/a/x.md')],
    ['no proper mark', { files: [file('stock/a/x', { mark: '../../secret' })], changelog: [] }],
    ['larger than', { files: [file('stock/a/x', { size: MOST.file + 1 })], changelog: [] }],
    ['names more than', { files: Array(MOST.files + 1).fill(0), changelog: [] }],
    ['no list `changelog`', { files: [] }],
    ['without a time', { files: [], changelog: [{ at: 'now', things: [] }] }],
    ['no list of files', []],
  ])('is refused whole: %s', (words, given) => { expect(() => readShelf(given)).toThrow(words); });

  it('steers no window with its words', () => {
    const { changelog } = readShelf({ files: [], changelog: [{ at: '2027-03-02 14:05', learned: 'We\u001b[31m learned\nmuch', things: ['stock/a/b'], won: { 'stock/a/b': '\u202eback', other: 'x' } }] });
    expect(changelog).toEqual([{ at: '2027-03-02 14:05', learned: 'We?[31m learned much', things: ['stock/a/b'], won: { 'stock/a/b': '?back' } }]);
  });
});

it('a card says what stays, however it is written', () => {
  expect([keptByCard('all of it', 'x.py'), keptByCard('`Drafts/`, *.wav', 'drafts/a.md'), keptByCard('drafts, *.WAV', 'loud/a.wav'), keptByCard('drafts', 'card.md')]).toEqual([true, true, true, false]);
});

it('a shelf may cite the open net and the picture beside a page, and nothing else that offer refuses', () => {
  const find = leakFinder(['first boat'], ['the wall is far too close to us']);
  const found = (text: string) => find(text, { sources: true, lies: (name) => !name.includes('/') }).map((leak) => leak.what);
  expect(found('see https://example.org/2027-03-02/rope.png) and proof.png')).toEqual([]);
  expect(found('see https://example.org/first-boat')).toEqual(['a name of the film']);
  for (const own of ['http://localhost:8791/x', 'http://192.168.0.2/x', 'https://me:word@example.org/x', 'http://studio.local/x']) expect(found(own)).toContain('an address of a site');
  expect(found('output/harbour/a.png')).toEqual(['a file of the production']);
  expect(find('https://example.org/x').map((leak) => leak.what)).toEqual(['an address of a site']);
});

it('news of a peer is what it made better in a thing we took, since then, while ours is another', () => {
  const entry = (at: string) => ({ at, learned: at, things: ['stock/a/b', 'stock/a/not-taken'], won: {} });
  const there = { files: [file('stock/a/b/x.py'), file('stock/a/not-taken/x.py')], changelog: [entry('2027-03-02 14:05:30'), entry('2027-03-02 10:00')] };
  const laid = (mark: string) => ({ version: '', files: { 'stock/a/b/x.py': mark }, taken: { 'stock/a/b': '2027-03-02 14:05' } });
  expect(newsOf(there, laid('000000000000'))).toEqual([{ ...entry('2027-03-02 14:05:30'), things: ['stock/a/b'] }]);
  expect(newsOf(there, laid(MARK))).toEqual([]);
  expect(since(shelf('stock/a/b/x', 'stock/a/c/x'), { files: [file('stock/a/b/x', { mark: '000000000000' }), file('stock/a/d/x')], changelog: [] }))
    .toEqual({ fresh: ['stock/a/d'], changed: ['stock/a/b'], gone: ['stock/a/c'], entries: [] });
});

it('only the group of the peers is written anew in greenlight.json', () => {
  const page = '{\n  "name": "Low tide",\n  "week": {"aim": 96}\n}\n';
  const one = withSetting(page, 'peers', { b: 'C:/b' });
  expect(one).toBe('{\n  "name": "Low tide",\n  "week": {"aim": 96},\n  "peers": {\n    "b": "C:/b"\n  }\n}\n');
  expect(withSetting(one, 'peers', {})).toBe('{\n  "name": "Low tide",\n  "week": {"aim": 96},\n  "peers": {}\n}\n');
  expect(JSON.parse(withSetting('{}', 'peers', { b: 'C:/{b}' }))).toEqual({ peers: { b: 'C:/{b}' } });
  expect(JSON.parse(withSetting('{"x": {"peers": {}}, "peers": {"b": "{"}}', 'peers', {}))).toEqual({ x: { peers: {} }, peers: {} });
});

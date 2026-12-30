/** Rules the page and the command once read each in their own way. Here is the case in which they differed. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOLDERS } from '../../../core/formats/folders.ts';
import { feeds } from '../../../core/production.ts';
import { areasInOrder, piecesOfArea } from '../../../core/rules/film.ts';
import { readFirstSight } from '../../server/read/first-sight.ts';

describe('the areas and pieces of a film', () => {
  it('name an area once, also where the work names it twice, and no folder that begins with a dot or a line', () => {
    expect(areasInOrder('1. market: a\n2. harbour: b\n3. market: c\n', ['_old', '.trash', 'harbour', 'lighthouse', 'market'])).toEqual(['market', 'harbour', 'lighthouse']);
  });

  it('take no folder for a piece that greenlight.json names in `not_pieces`', () => {
    const found = piecesOfArea([], ['_drafts', 'code', 'quay', 'room', 'sketches'], ['code'], (folder) => (folder === 'sketches' ? [] : ['idea.md']));
    expect(found.map((p) => p.piece)).toEqual(['quay']);
  });
});

describe('the feeds', () => {
  it('lie below places: none in a folder that is nobody\'s, none below a room', () => {
    const root = mkdtempSync(join(tmpdir(), 'greenlight-feeds-'));
    const places = ['harbour', 'harbour/quay', 'harbour/quay/rope/knot', 'harbour/_drafts', '.trash/quay', 'harbour/room/old', 'harbour/quay/rope/knot/fibre'];
    for (const place of places) {
      mkdirSync(join(root, FOLDERS.areas, place, 'room'), { recursive: true });
      writeFileSync(join(root, FOLDERS.areas, place, 'room', 'feed.jsonl'), '');
    }
    expect(feeds({ root, paths: FOLDERS }).map((f) => f.place).sort()).toEqual(['harbour', 'harbour/quay', 'harbour/quay/rope/knot']);
    rmSync(root, { recursive: true, force: true });
  });
});

describe('a page of first sight', () => {
  it('counts as strangers only what stands under `Stranger N`', () => {
    const page = '# First sight: a\n\n- meant: A boat lies down.\n\n## Stranger 1\n1. A boat.\n\n## Afterwards\nWe talked.\n\n## The reader who compared\nWORD: same\n';
    expect(readFirstSight(page)?.strangers).toEqual([{ name: 'Stranger 1', lines: ['A boat.'] }]);
  });
});

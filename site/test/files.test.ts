import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { expand } from '../server/media/files.ts';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'greenlight-files-'));
  mkdirSync(join(root, 'boat'));
  for (const name of ['fog-0001.png', 'fog-1.png', 'boat-1920.mp4', 'boat-2.mp4']) writeFileSync(join(root, 'boat', name), '');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const names = (where: string): string[] => expand(root, where, () => true).map((f) => f.path).sort();

describe('the files of a place', () => {
  it('leaves the numbered frames of a film out, and keeps a film that ends in its width', () => {
    expect(names('boat')).toEqual(['boat/boat-1920.mp4', 'boat/boat-2.mp4', 'boat/fog-1.png']);
  });
  it('reads a star in the last part', () => {
    expect(names('boat/boat-*.mp4')).toEqual(['boat/boat-1920.mp4', 'boat/boat-2.mp4']);
  });
});

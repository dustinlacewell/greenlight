/** Which files make the director's own program: a change to one of them, and to no other, puts a new one in its place. */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadedBy } from '../server/base/imports.ts';
import { hostsEnv, versionOf } from '../server/director/start.ts';
import { fixture } from './fixture.ts';

const SITE = join(import.meta.dirname, '..');
const HOST = 'server/director/host.ts';

describe('the version of the director\'s program', () => {
  let top: string;
  let site: string;
  const put = (file: string, text: string) => { mkdirSync(dirname(join(site, file)), { recursive: true }); writeFileSync(join(site, file), text); };
  beforeEach(() => {
    top = mkdtempSync(join(tmpdir(), 'greenlight-version-'));
    site = join(top, 'site');
    put(HOST, "import { one } from './one.ts';\nimport type { Shape } from '../media/shape.ts';\n");
    put('server/director/one.ts', "import { join } from 'node:path';\nexport { two as one } from '../../shared/two.ts';\nconst later = () => import('../news/later.ts');\n");
    put('shared/two.ts', "import '../server/director/one.ts';\nexport const two = 2;\n");
    put('server/news/later.ts', 'export const later = 1;\n');
    put('server/media/shape.ts', 'export interface Shape { a: 1 }\n');
    put('server/media/thumbnail.ts', "import { two } from '../../shared/two.ts';\n");
  });
  afterEach(() => rmSync(top, { recursive: true, force: true }));

  it('is another one after a change to what the host reaches, in one step, in two, or later while it runs', () => {
    const seen = new Set([versionOf('', site)]);
    for (const file of [HOST, 'server/director/one.ts', 'shared/two.ts', 'server/news/later.ts']) {
      appendFileSync(join(site, file), 'const more = 1;\n');
      const now = versionOf('', site);
      expect(seen.has(now), file).toBe(false);
      seen.add(now);
    }
  });

  it('is another one with other packages, and with another page on how to direct', () => {
    const seen = new Set([versionOf('', site)]);
    for (const file of ['pnpm-lock.yaml', '../template/director-agent.md']) {
      put(file, 'one');
      seen.add(versionOf('', site));
      put(file, 'two');
      seen.add(versionOf('', site));
    }
    expect(seen.size).toBe(5);
  });

  it('stays after a change to a thumbnail file, a new file, or a type that is gone before the program runs', () => {
    const before = versionOf('', site);
    put('server/media/thumbnail.ts', 'export const width = 1;\n');
    put('server/media/new.ts', 'export const width = 1;\n');
    put('server/media/shape.ts', 'export interface Shape { b: 2 }\n');
    expect(versionOf('', site)).toBe(before);
  });
});

describe('the files that count', () => {
  it('are the very ones that Node loads for the host, and none of the small pictures', () => {
    const f = fixture();
    try {
      f.put('greenlight.json', '{}');
      const told = `import { registerHooks } from 'node:module'; registerHooks({ load(url, context, next) { console.log('LOADED ' + url); return next(url, context); } });`;
      // For reading only the host ends by itself, when everything is loaded and before it does anything.
      const { stdout, stderr } = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(told)}`, join(SITE, HOST), 'v-test'],
        { cwd: f.root, env: { ...hostsEnv(process.env, f.root), GREENLIGHT_READONLY: '1' }, encoding: 'utf8', windowsHide: true });
      expect(stderr).toContain('nothing may be written into this production');
      const loaded = [...stdout.matchAll(/^LOADED (file:.*)$/gm)].map(([, url]) => relative(SITE, fileURLToPath(url)).replaceAll('\\', '/')).sort();
      expect(loadedBy(SITE, HOST)).toEqual(loaded);
      for (const small of ['small', 'pictures', 'ahead', 'scrub']) expect(loaded).not.toContain(`server/media/${small}.ts`);
    } finally { f.remove(); }
  });
});

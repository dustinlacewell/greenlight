/**
 * Who may lean on whom in the site. What still breaks the rules is listed in layers.open.json. That list only gets
 * shorter: a new breach fails, and so does a mended one that is still listed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importsOf } from '../server/base/imports.ts';
import { breaches } from './layers-breaches.ts';
import open from './layers.open.json' with { type: 'json' };

const SITE = resolve(import.meta.dirname, '..');
const sources = ['server', 'shared', 'src'].flatMap((top) => (readdirSync(join(SITE, top), { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f)).map((f) => `${top}/${f.replaceAll('\\', '/')}`)).map((file) => ({ file, text: readFileSync(join(SITE, file), 'utf8') }));

describe('the layers of the site', () => {
  it('break no rule that is not listed, and list none that is mended', () => {
    const found = breaches(sources), listed = new Set<string>(open), now = new Set(found);
    expect({ new: found.filter((b) => !listed.has(b)), mended: open.filter((b) => !now.has(b)) }).toEqual({ new: [], mended: [] });
  });

  it('are read rightly', () => {
    const put = (file: string, ...to: string[]) => ({ file, text: to.map((t) => `import { a } from '${t}';`).join('\n') });
    expect(breaches([
      put('shared/a.ts', '../server/read/a.ts'),
      put('server/base/a.ts', 'node:fs', './b.ts', '../../shared/a.ts'),
      put('server/read/a.ts', '../../src/a.ts', '../http/a.ts', '../write/a.ts'),
      put('server/model/a.ts', 'node:fs/promises', '@anthropic-ai/claude-agent-sdk'),
      put('server/start.ts', './http/a.ts'),
      put('src/a.ts', '../server/read/a.ts', './b.ts'),
      { file: 'src/b.ts', text: "import type { A } from '../server/read/a.ts';\nexport { a } from './c.ts';" },
      { file: 'src/c.ts', text: "const a = await import('./a.ts');" },
      { file: 'src/d.ts', text: "import type { E } from './e.ts';" },
      put('src/e.ts', './d.ts'),
    ])).toEqual([
      'a model touches no disk, no process and no net: server/model/a.ts -> node:fs/promises',
      'a ring: server/read/a.ts, src/a.ts, src/b.ts, src/c.ts',
      'nobody inside leans on http: server/read/a.ts -> server/http/a.ts',
      'one file knows the agent program: server/model/a.ts -> @anthropic-ai/claude-agent-sdk',
      'readers and models do not write: server/read/a.ts -> server/write/a.ts',
      'shared stands alone: shared/a.ts -> server/read/a.ts',
      'the base leans on nothing of ours: server/base/a.ts -> shared/a.ts',
      'the pages run nothing of the server: src/a.ts -> server/read/a.ts',
      'the server does not know the pages: server/read/a.ts -> src/a.ts',
    ]);
  });
});

describe('the imports of a file', () => {
  it('are found however they are written, and not in comments', () => {
    expect(importsOf(`/** import { no } from './no.ts'; */
import './side.css';
import a, {
  b,
} from './several-lines.ts';
import type { T } from './type.ts';
import { type U } from './stays.ts';
// import { no } from './no.ts';
export * from './again.ts';
export const words = 'from here';
type V = typeof import('./only-type.ts');
const later = () => import('./later.ts');`)).toEqual([
      { to: './side.css', runs: true }, { to: './several-lines.ts', runs: true }, { to: './type.ts', runs: false },
      { to: './stays.ts', runs: true }, { to: './again.ts', runs: true }, { to: './only-type.ts', runs: false }, { to: './later.ts', runs: true },
    ]);
  });
});

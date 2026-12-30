/** Finds where the things a page names lie, and says each by its title. Only pages and pictures that may be served. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { inside } from '../base/inside.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { read, servable } from '../read/studio-disk.ts';
import { mentions, places } from './links.ts';
import type { Links, Said, Target } from './shapes.ts';
import { headOf, nameOf } from './words.ts';

function targetOf(root: string, said: string, page: string): Target | undefined {
  for (const path of places(said, page)) {
    if (!existsSync(join(root, path))) continue;
    if (servable(root, path)) return { path, title: headOf(read(root, path) ?? '', path).title, kind: 'page' };
    if (kindOf(path) && inside(root, path)) return { path, title: nameOf(path), kind: 'picture' };
  }
}

export function linksOf(root: string, text: string, page: string): Links {
  const out: Links = {};
  for (const said of mentions(text)) {
    const target = targetOf(root, said, page);
    if (target && target.path !== page) out[said] = target;
  }
  return out;
}
export const said = (root: string, path: string, text: string | undefined): Said | undefined =>
  (text ? { path, text, links: linksOf(root, text, path) } : undefined);

/** What a page names, and the places where that may lie. Pure: whether it lies there is asked by the caller. */
import { DIR, short } from '../../shared/folders.ts';
import { posix } from 'node:path';

/** `[words](where)`, `where` in backticks, and `(field/page)` as the researchers write it. The web is not asked. */
export function mentions(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)) out.add(m[1]);
  for (const m of text.matchAll(/`([^`\n]+)`/g)) out.add(m[1]);
  for (const m of text.matchAll(/\(((?:[\w-]+\/)+[\w-]+(?:\.md)?)\)/g)) out.add(m[1]);
  return [...out].filter((said) => /^[\w./ -]+$/.test(said.split('#')[0]) && /[/.]/.test(said) && !/^\.+$/.test(said));
}

const FILE = /\.[a-z0-9]{2,4}$/i;
/** Every path a mention on `page` may stand for, the likeliest first. All are from the film's folder and stay in it. */
export function places(said: string, page: string): string[] {
  const path = said.split('#')[0].trim().replace(/\/+$/, '');
  const here = posix.dirname(page);
  const [kind, own, part] = short(page).split('/');
  const dept = kind === 'departments' ? `${DIR.departments}/${own}` : undefined;
  const field = kind === 'knowledge' ? `${DIR.knowledge}/${own}` : undefined;
  const side = field && /^[ab](?=$|-)/.exec(part ?? '')?.[0];
  const roots = [here, '', DIR.departments.slice(0, Math.max(0, DIR.departments.lastIndexOf('/'))), ...(dept ? [dept, `${dept}/techniques`, `${dept}/handbook`, DIR.departments] : []),
    ...(field ? [...(side ? [`${field}/${side}`] : []), field, `${field}/a`, `${field}/b`] : []), DIR.knowledge, DIR.stock, DIR.output, DIR.areas];
  const ends = FILE.test(path) ? [''] : ['.md', '/card.md', '/department.md'];
  return [...new Set(roots.flatMap((root) => ends.map((end) => posix.normalize(posix.join(root, path + end)))))]
    .filter((p) => !p.startsWith('..') && !p.startsWith('/') && !p.includes(':'));
}

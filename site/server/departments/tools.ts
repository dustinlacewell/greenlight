/** What a department built and can use again: its parts of the stock, each with its proof, and its checks. */
import { DIR, proofOf } from '../../shared/folders.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { files, list, mtime, read } from '../read/studio-disk.ts';
import { type Dept } from './house.ts';
import type { Tool, ToolShelf } from './shapes.ts';
import { headOf, nameOf, saysOfItself, upper } from './words.ts';
import { stockCardOf } from '../../../core/production.ts';

const picture = (root: string, path?: string) => (path ? { picture: { path, mtime: mtime(root, path) } } : {});

/** `stock/light` is all of a kind, `stock/lens/one-lamp` one part. */
function partsOf(root: string, path: string): string[] {
  const [, kind, name] = path.split('/');
  if (!kind) return [];
  return name ? [`${kind}/${name}`] : list(root, `${DIR.stock}/${kind}`).folders.map((n) => `${kind}/${n}`);
}

export function stockTool(root: string, id: string): Tool {
  const at = `${DIR.stock}/${id}`;
  const all = files(root, at);
  const images = all.filter((f) => kindOf(f) === 'image');
  const page = stockCardOf({ paths: DIR }, id);
  const card = all.includes(page) ? headOf(read(root, page) ?? '', page) : undefined;
  return {
    id, name: nameOf(id), what: upper(card?.what ?? ''), ...(card ? { path: page } : {}),
    ...picture(root, images.find((f) => f === proofOf(id)) ?? images[0]),
  };
}

/** A check is a program that says what it does in its first lines, or a page. One without a word is not shown. */
function checksOf(root: string, d: Dept): Tool[] {
  const all = files(root, `${DIR.departments}/${d.id}/checks`, 0);
  return all.filter((f) => /\.(py|md|mts|ts|sh)$/.test(f) && !/\/test_[^/]*$/.test(f)).map((f): Tool => {
    const stem = f.replace(/\.\w+$/, '');
    const text = read(root, f) ?? '';
    const page = f.endsWith('.md') ? headOf(text, f) : undefined;
    return {
      id: `checks/${stem.slice(stem.lastIndexOf('/') + 1)}`, name: page?.title ?? nameOf(stem.replaceAll('_', '-')), what: upper(page ? page.what ?? '' : saysOfItself(text)),
      ...(page ? { path: f } : {}), ...picture(root, all.find((p) => kindOf(p) === 'image' && p.startsWith(`${stem}.`))),
    };
  }).filter((t) => t.what || t.path);
}

export function toolsOf(root: string, d: Dept): ToolShelf[] {
  const stock = [...new Set(d.works.filter((w) => w.path.startsWith('stock/')).flatMap((w) => partsOf(root, w.path)))].map((id) => stockTool(root, id));
  const checks = checksOf(root, d);
  // What can be looked at stands first.
  const seen = (a: Tool, b: Tool) => +!!b.picture - +!!a.picture || a.name.localeCompare(b.name);
  return [{ name: 'Built to be used again', tools: stock.sort(seen) }, { name: 'How they check the work', tools: checks.sort(seen) }].filter((s) => s.tools.length);
}

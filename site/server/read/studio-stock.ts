/** What can be used again: every part of the stock, its card, its picture, and where the areas use it. */
import { DIR, proofOf } from '../../shared/folders.ts';
import type { StudioOwned, StudioPart, StudioPartDetail, StudioUse } from '../../shared/studio-types.ts';
import { plainName, plainPlace } from '../model/studio-words.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { files, list, mtime, read } from './studio-disk.ts';
import { front } from './studio-parse.ts';
import { stockCardOf } from '../../../core/production.ts';

const TEXT = /\.(md|py|cu|cuh|h|cpp|json|sh|txt|ts|mts|js)$/i;

function partOf(root: string, kind: string, name: string): StudioPart {
  const at = `${DIR.stock}/${kind}/${name}`;
  const pictures = files(root, at).filter((f) => kindOf(f) === 'image');
  const proof = pictures.find((f) => f === proofOf(`${kind}/${name}`)) ?? pictures[0];
  const page = stockCardOf({ paths: DIR }, `${kind}/${name}`);
  const card = read(root, page);
  return {
    id: `${kind}/${name}`, title: plainName(name), what: card === undefined ? '' : front(card).what ?? '',
    picture: proof ? { path: proof, title: plainName(name), mtime: mtime(root, proof) } : undefined,
    card: card === undefined ? undefined : page,
  };
}

export function owned(root: string): StudioOwned {
  return {
    kinds: list(root, DIR.stock).folders.map((kind) => ({
      name: kind, title: plainName(kind), parts: list(root, `${DIR.stock}/${kind}`).folders.map((name) => partOf(root, kind, name)),
    })).filter((k) => k.parts.length),
  };
}

/** A text names the part when its path stands there whole: "stock/place/door" is not "stock/place/doors". */
export const names = (text: string, id: string): boolean => {
  const escaped = id.split('/').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(['stock', ...escaped].join('[/\\\\]+') + '(?![\\w-])').test(text);
};

export function part(root: string, id: string): StudioPartDetail | undefined {
  const [kind, name, ...more] = id.split('/');
  if (more.length || !list(root, DIR.stock).folders.includes(kind) || !list(root, `${DIR.stock}/${kind}`).folders.includes(name)) return;
  const used = new Map<string, StudioUse>();
  for (const f of files(root, DIR.areas)) {
    if (!TEXT.test(f) || !names(read(root, f) ?? '', id)) continue;
    // A folder of parts is a copy kept beside the work that uses them.
    const folder = f.slice(0, f.lastIndexOf('/')).replace(/\/parts$/, '');
    used.set(folder, { path: folder, title: plainPlace(folder) });
  }
  return { part: partOf(root, kind, name), used: [...used.values()].sort((a, b) => a.path.localeCompare(b.path)) };
}

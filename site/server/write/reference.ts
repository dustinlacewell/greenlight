/**
 * What the patron brings: a picture or a link, with a few words, for a shot, a scene or the whole film.
 * It is written into the intake and nowhere else. The server makes the name, and never writes over anything.
 * A link is written down; nothing is fetched.
 */
import { asFolder, ID, pages } from '../../shared/folders.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReferenceRequest, TakeBackRequest } from '../../shared/types.ts';
import { readReference, webAddress } from '../read/reference.ts';
import { flat, slug } from '../../../core/formats/text.ts';
import { filmTree } from '../read/film-tree.ts';
import { versionedOf } from '../../../core/formats/timeline.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { clockText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';

export const MOST_BYTES = 25_000_000;

/** What the bytes are, not what the name says. */
export function pictureType(b: Buffer): 'png' | 'jpg' | 'webp' | undefined {
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
}
const isHeic = (b: Buffer) => b.subarray(4, 8).toString() === 'ftyp' && /^(hei|hev|mif1|msf1)/.test(b.subarray(8, 12).toString());

export function pictureOf(data: string): { bytes: Buffer; type: string } {
  const bytes = Buffer.from(data.replace(/^data:[^,]*,/, ''), 'base64');
  if (isHeic(bytes)) throw new Refused('this is an iPhone HEIC picture. Take a screenshot of it, then put in the screenshot');
  const type = pictureType(bytes);
  if (!type) throw new Refused('only a JPEG, PNG or WebP picture');
  if (bytes.length > MOST_BYTES) throw new Refused('the picture is over 25 MB');
  return { bytes, type };
}

function address(link: string): string {
  const found = link.length <= 2000 ? webAddress(link.trim()) : undefined;
  if (!found) throw new Refused('that is not a web link');
  return found;
}

/** The name of the scene, shot or element, or nothing when there is no such thing. */
function nameOf(root: string, to: string): string | undefined {
  if (to === 'film') return 'The whole film';
  if (!ID.test(to)) return;
  const tree = filmTree(root);
  return [...tree.sections.flatMap((s) => s.scenes), ...versionedOf(tree)].find((x) => x.id === to)?.name;
}

/** A name from the words that no file in the folder has, whatever its ending. */
function freeName(folder: string, line: string): string {
  let held: string[] = [];
  try { held = readdirSync(folder); } catch { /* the folder is made with the first file */ }
  const taken = new Set(held.map((f) => f.split('.')[0].toLowerCase()));
  const said = slug(line).slice(0, 30).replace(/-+$/, '') || 'picture';
  // Windows keeps these names for its devices, whatever the ending.
  const base = /^(con|prn|aux|nul|com\d|lpt\d)$/.test(said) ? `the-${said}` : said;
  const letters = (k: number): string => (k < 26 ? '' : letters(Math.floor(k / 26) - 1)) + String.fromCharCode(97 + (k % 26));
  let name = base;
  for (let k = 1; taken.has(name); k++) name = `${base}-${letters(k)}`;
  return name;
}

export function addReference(root: string, r: ReferenceRequest, at = new Date()): string {
  const to = String(r.to);
  const thing = nameOf(root, to);
  if (!thing) throw new Refused('there is no such scene or shot');
  // A picture may come without a word.
  const line = flat(String(r.line ?? '')).slice(0, 500) || (r.pictures?.length ? 'A picture, sent without words' : '');
  if (!line) throw new Refused('write a few words: why this?');
  if (!r.data === !r.link) throw new Refused('give one picture or one link');
  const shot = r.data ? pictureOf(String(r.data)) : undefined;
  const link = shot ? undefined : address(String(r.link));
  const dir = `${pages.references}/${asFolder(to)}`;
  const name = freeName(join(root, dir), line);
  if (shot) writeWhole(join(root, dir, `${name}.${shot.type}`), shot.bytes);
  writeWhole(join(root, dir, `${name}.md`), `---
what: ${line}
state: raw
basis: seen
from: the patron, through the site
---
# A reference from the patron

- words: ${line}
- for: ${thing} (${to})
- day: ${clockText(at)}
- from: the patron
- ${shot ? `picture: ${name}.${shot.type}` : `link: ${link}`}

We do not know whose work it is. Look at it; do not put it in the film.
When the crew has used it, write a line here that starts "- used:", then what for, a comma and the day.
`);
  return `${dir}/${name}.${shot ? shot.type : 'md'}`;
}

/** "Not this one": the page beside it gets a line, and the undo takes that line out. No file is ever removed. */
export function takeBack(root: string, r: TakeBackRequest, at = new Date()): void {
  const page = String(r.page);
  if (!new RegExp(`^${pages.references}/[\\w-]+/[\\w-]+\\.md$`).test(page)) throw new Refused('there is no such reference');
  let text = '';
  try { text = readFileSync(join(root, page), 'utf8'); } catch { /* said below */ }
  if (!readReference(text)) throw new Refused('there is no such reference');
  const kept = text.replace(/^- dropped: .*(\r?\n|$)/gm, '');
  const line = `- dropped: ${clockText(at)}`;
  // It stands with the other fields, right under who it is from; at the end where somebody took that line out.
  const field = /^- from: .*$/m;
  const marked = field.test(kept) ? kept.replace(field, (from) => `${from}\n${line}`) : `${kept.trimEnd()}\n${line}\n`;
  writeWhole(join(root, page), r.dropped ? marked : kept);
}

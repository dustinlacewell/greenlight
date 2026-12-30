/**
 * Pictures that go with a remark. They come first, each alone, and wait in the marks folder; when the words are written,
 * each gets its place beside the drawn marks of its thing. The server makes every name. A picture stays in the waiting
 * place for some days, so that words that failed can be sent again.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { asFolder, ID, pages } from '../../shared/folders.ts';
import { isPictureId, MOST_PICTURES, pictureEnd, pictureName } from '../../shared/pictures.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { Refused } from '../../../core/refused.ts';
import { pictureOf } from './reference.ts';

export const arriving = (): string => `${pages.marks}/_arriving`;
const WAITS = 7 * 24 * 3600_000;
const KINDS = ['png', 'jpg', 'webp'];
/** An answer may take along the pictures of a drawing beside its own. */
const MOST_TOGETHER = 2 * MOST_PICTURES;

const list = (dir: string): string[] => { try { return readdirSync(dir); } catch { return []; } };

function sweep(dir: string, now: number): void {
  for (const name of list(dir)) {
    const path = join(dir, name);
    try { if (now - statSync(path).mtimeMs > WAITS) rmSync(path); } catch { /* gone already, or in use: the next time */ }
  }
}

/** One picture, on its way. The same one sent again changes nothing. */
export function takePicture(root: string, data: { id?: unknown; data?: unknown }, now = Date.now()): { id: string } {
  if (!isPictureId(data?.id)) throw new Refused('a picture has an id');
  const { bytes, type } = pictureOf(String(data.data ?? ''));
  const dir = join(root, arriving());
  sweep(dir, now);
  const here = `${data.id}.${type}`;
  if (!list(dir).includes(here)) writeWhole(join(dir, here), bytes);
  return { id: data.id };
}

export function pictureIds(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || !v.every(isPictureId)) throw new Refused('those are not pictures');
  if (new Set(v).size > MOST_TOGETHER) throw new Refused(`${MOST_PICTURES} pictures go with one remark, not more`);
  return [...new Set(v)];
}

/** One that has come and is to stand elsewhere: its bytes, as they are sent. */
export function arrivedData(root: string, id: string): string {
  const name = list(join(root, arriving())).find((n) => KINDS.some((k) => n === `${id}.${k}`));
  if (!name) throw new Refused('a picture has not come through. Send it once more');
  return readFileSync(join(root, arriving(), name)).toString('base64');
}

/** The pictures of a remark, laid beside the marks of its thing: their paths. None is laid before all are known to be here. */
export function layPictures(root: string, thing: string, when: string, v: unknown): string[] {
  const ids = pictureIds(v);
  if (!ids.length) return [];
  if (!ID.test(thing)) throw new Refused('that is not the name of a thing');
  const dir = join(root, pages.marks, asFolder(thing));
  const [laid, arrived] = [list(dir), list(join(root, arriving()))];
  const found = ids.map((id) => {
    const before = laid.find((n) => KINDS.some((k) => n.endsWith(`${pictureEnd(id)}.${k}`)));
    if (before) return { path: `${pages.marks}/${asFolder(thing)}/${before}` };
    const came = arrived.find((n) => KINDS.some((k) => n === `${id}.${k}`));
    if (!came) throw new Refused('a picture has not come through. Send it once more');
    return { path: `${pictureName(thing, when, id)}${came.slice(came.lastIndexOf('.'))}`, from: came };
  });
  mkdirSync(dir, { recursive: true });
  for (const { path, from } of found) if (from) copyFileSync(join(root, arriving(), from), join(root, path));
  return found.map((p) => p.path);
}

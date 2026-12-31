/** The words of a talk of the record, read again only when its page was written again. */
import { DIR } from '../../shared/folders.ts';
import { mtime, read } from './studio-disk.ts';
import { front } from './studio-parse.ts';
import { recordOf } from '../../../core/production.ts';

const pages = new Map<string, { at: number; text: string }>();
export function pageText(root: string, page: string): string {
  const path = recordOf({ paths: DIR }, page);
  const at = mtime(root, path);
  const have = pages.get(path + root);
  if (have?.at === at) return have.text;
  const text = front(read(root, path) ?? '').body;
  pages.set(path + root, { at, text });
  return text;
}

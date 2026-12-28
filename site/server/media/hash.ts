/** The short hash of a file's content: the one the sent list uses. */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { learning, type FileFacts } from './learning.ts';

export async function hashOf(full: string): Promise<string> {
  const sum = createHash('sha1');
  await pipeline(createReadStream(full), sum);
  return sum.digest('hex').slice(0, 12);
}

/** The hash of a file as it is now, as far as it is known. */
export type HashOf = (file: FileFacts) => string | undefined;
export const hashes = (root: string, learnt: () => void): HashOf => learning(root, learnt, hashOf);

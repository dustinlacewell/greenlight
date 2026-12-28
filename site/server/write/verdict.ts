/** A verdict of the patron, written on the page of its area (docs/formats/verdicts.md). Loved also gives the heart. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../../shared/folders.ts';
import { pictureMarks } from '../../shared/pictures.ts';
import type { VerdictRequest } from '../../shared/types.ts';
import { kindOf } from '../media/kinds.ts';
import { flat, unix } from '../read/text.ts';
import { locked, writeWhole } from './atomic.ts';
import { setHeart } from './heart.ts';
import { clockText } from './notes.ts';
import { Refused } from './ops.ts';
import { layPictures } from './pictures.ts';

/** Where their words came in, so that the page does not say they were said to the director. */
export const BY = 'typed in the site';

const head = (kind: string) => `---
what: the patron's verdicts on ${kind}, newest first
state: argued
basis: recorded
from: written by the site as they are given
---
# Verdicts: ${kind}

`;

function check(v: VerdictRequest): void {
  if (!['loved', 'liked', 'mixed', 'refused'].includes(v.grade)) throw new Refused('loved, liked, mixed or refused');
  if (!/^[\w-]+$/.test(v.kind) || v.kind === 'sent') throw new Refused('no such kind of place');
  if (!kindOf(v.file) || v.file.includes('..') || v.file.includes('`') || /^([/\\]|[a-z]:)/i.test(v.file)) throw new Refused('that is not a picture or a film of this film');
}

/** One entry. `pictures`: their paths. Pure. */
export function verdictEntry(v: VerdictRequest, when: string, pictures: string[] = []): string {
  check(v);
  const words = flat(v.words).replace(/"/g, "'");
  return [
    `## ${flat(v.title) || v.file.slice(v.file.lastIndexOf('/') + 1)}`,
    `- **the work:** \`${v.file}\``,
    `- **words:** "${words}" (${when}; ${BY})`,
    ...(pictures.length ? [`- **pictures:**${pictureMarks(pictures)}`] : []),
    `- **verdict:** ${v.grade}`,
    `- **about:** ${flat(v.about)}`,
  ].join('\n');
}

/** The page with the entry on top of the others. Pure. */
export function withEntry(page: string, entry: string): string {
  const at = page.search(/^## /m);
  return at < 0 ? `${page.trimEnd()}\n\n${entry}\n` : `${page.slice(0, at)}${entry}\n\n${page.slice(at)}`;
}

export async function giveVerdict(root: string, request: VerdictRequest, at = new Date()): Promise<void> {
  check(request);
  if (!statSync(join(root, request.file), { throwIfNoEntry: false })) throw new Refused('that file is not there');
  const when = clockText(at);
  const entry = verdictEntry(request, when, layPictures(root, request.thing ?? 'film', when, request.pictures));
  const path = join(root, DIR.verdicts, `${request.kind}.md`);
  locked(path, () => writeWhole(path, withEntry(existsSync(path) ? unix(readFileSync(path, 'utf8')) : head(request.kind), entry)));
  // The verdict stands, whatever becomes of the heart.
  if (request.grade === 'loved') await setHeart(root, { file: request.file, on: true }).catch((e) => console.error('no heart was set:', (e as Error).message));
}

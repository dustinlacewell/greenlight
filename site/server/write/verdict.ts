/** A verdict of the patron, written on the page of its area (docs/formats/verdicts.md). Loved also gives the heart. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../../shared/folders.ts';
import { pictureMarks } from '../../../core/formats/marks.ts';
import type { VerdictRequest } from '../../shared/types.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { flat } from '../../../core/formats/text.ts';
import { changePage, TEXT } from '../../../core/store/page.ts';
import { entryText, isGrade, putOnTop } from '../../../core/formats/verdicts.ts';
import { setHeart } from './heart.ts';
import { clockText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';
import { layPictures } from './pictures.ts';
import { verdictsOf } from '../../../core/production.ts';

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
  if (!isGrade(v.grade)) throw new Refused('loved, liked, mixed or refused');
  if (!/^[\w-]+$/.test(v.kind) || v.kind === 'sent') throw new Refused('no such kind of place');
  if (!kindOf(v.file) || v.file.includes('..') || v.file.includes('`') || /^([/\\]|[a-z]:)/i.test(v.file)) throw new Refused('that is not a picture or a film of this film');
}

/** One entry. `pictures`: their paths. Pure. */
export function verdictEntry(v: VerdictRequest, when: string, pictures: string[] = []): string {
  check(v);
  return entryText({ title: flat(v.title) || v.file.slice(v.file.lastIndexOf('/') + 1), file: v.file, words: flat(v.words), at: when, where: BY, grade: v.grade, about: [flat(v.about)], pictures: pictureMarks(pictures).trim() });
}

export async function giveVerdict(root: string, request: VerdictRequest, at = new Date()): Promise<void> {
  check(request);
  if (!statSync(join(root, request.file), { throwIfNoEntry: false })) throw new Refused('that file is not there');
  const when = clockText(at);
  const entry = verdictEntry(request, when, layPictures(root, request.thing ?? 'film', when, request.pictures));
  const path = join(root, verdictsOf({ paths: DIR }, request.kind));
  await changePage(path, TEXT, (page) => putOnTop(page || head(request.kind), entry));
  // The verdict stands, whatever becomes of the heart.
  if (request.grade === 'loved') await setHeart(root, { file: request.file, on: true }).catch((e) => console.error('no heart was set:', (e as Error).message));
}

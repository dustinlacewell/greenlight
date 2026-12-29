/** /api/studio/bets: what the crew bet the patron would choose. Only where the settings name the page (`site.bets`). */
import { DIR, pages } from '../../shared/folders.ts';
import { betsOf, readBets } from '../model/bets.ts';
import { filmTree } from './film-tree.ts';
import { verdicts } from './made-shot.ts';
import { readNotes } from './notes.ts';
import { quoted } from './play.ts';
import { readSent } from './sent.ts';
import { mtime, read } from './studio-disk.ts';
import type { StudioAnswer } from './studio.ts';

export function betsAnswer(root: string, page: string): StudioAnswer {
  const body = betsOf(readBets(read(root, page) ?? ''), {
    timeline: filmTree(root),
    sent: readSent(read(root, `${DIR.verdicts}/sent.md`) ?? '').items,
    notes: readNotes(read(root, pages.notes) ?? '').items,
    verdicts: verdicts(root),
    quoted: quoted(root),
    version: (file) => mtime(root, file),
  });
  return { status: 200, body };
}

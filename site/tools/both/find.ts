import { GROUPS } from '../../../core/rules/finds.ts';
import { readWords } from '../../../core/formats/wordlist.ts';
import { page } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const NEEDS = ['a boat that lies down in the mud', 'the mud looks like plastic', 'the sound of a rope', 'light', 'what does the camera do when the wave comes?', "it's too fast and doesn't hold",
  'warm lamp in the night', 'nobody saw the xylophone 1978', 'the and of', '?!', 'Größe über Wasser', '--more is a sentence', 'how do we prove that a picture is filmed'];

const runs: Runs = (p) => {
  const { things, signs } = readWords(page(p, p.paths.words));
  const named = [...things.slice(0, 6).map((t) => `where is ${t.names.at(-1)}`), ...signs.slice(0, 6).map((s) => s.seen)];
  return [
    ...[...NEEDS, ...named].map((need) => ({ typed: ['find', need] })),
    ...GROUPS.map((group) => ({ typed: ['find', 'the', 'rope', 'and', 'the', 'light', '--more', group] })),
    { typed: ['find'] },
    { typed: ['find', 'x', '--more', 'other'] },
    { typed: ['find', 'the xylophone'], before: { [`${p.paths.knowledge}/both-music.md`]: '---\nwhat: what a xylophone sounds like\n---\n# Xylophone\r\n\r\nA xylophone is struck with two sticks of wood.\n' } },
    { typed: ['find', 'the xylophone'], before: { [`${p.paths.knowledge}/both-music.md`]: '# Nothing\n\nNow another page stands here, of harps and strings.\n' } },
    { typed: ['find', 'the xylophone and the harp'], before: { [`${p.paths.stock}/sound/both-harp/card.md`]: '# Harp\n\n## What went wrong\n\nThe harp is wrong when `it` hums *too* long after the last string.\n' } },
    { typed: ['find', 'harp'], before: { [`${p.paths.knowledge}/both-music.md`]: null } },
    { typed: ['help', 'find'] },
  ];
};
export default runs;

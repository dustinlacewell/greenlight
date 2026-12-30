import { createHash } from 'node:crypto';
import { areaNames, pieceNames } from '../../../core/production.ts';
import { clip } from './clip.ts';
import type { Runs } from './runs.ts';

const mark = (bytes: string | Uint8Array): string => createHash('sha1').update(bytes).digest('hex').slice(0, 12);
const boat = '---\nwhat: the boat\n---\n# Boat\nprogram: `code/boat.py`\npicture: sketch.png\nplaces: film, harbour\n\n## Must be there\n1. a hull that lies down — schön\n2. wet "rope"\n\n## Notes\n3. not this\n';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const piece = `${area}/${pieceNames(p, area)[0]}`;
  const picture = `${p.paths.output}/${piece}/still.PNG`;
  const film = `${p.paths.output}/${piece}/both-fall.mp4`;
  const m = p.paths.masters;
  const two = { [`${m}/boat.md`]: boat, [`${m}/Quay.md`]: '# Quay\nplaces: lighthouse\n\n## Must be there\n1. stone\n', [`${m}/no-master.md`]: 'words' };
  const answer = 'Here:\r\nboat 1 yes | the hull lies\n- Boat 2 weak: barely\nquay 9 no\n';
  return [
    { typed: ['masters'] },
    { typed: ['masters'], before: two },
    { typed: ['masters', area] },
    { typed: ['masters', piece] },
    { typed: ['masters', 'lighthouse'] },
    { typed: ['masters', 'market'] },
    { typed: ['masters', '-'] },
    { typed: ['masters', 'nowhere'] },
    { typed: ['masters', 'shows'] },
    { typed: ['masters', 'seen', 'a', 'b', 'c'] },
    { typed: ['masters', 'shows', picture, 'boat'], before: { [picture]: 'a picture', 'sketch.png': 'a sketch' } },
    { typed: ['masters', 'shows', picture, ' Quay , boat ,'] },
    { typed: ['masters', 'shows', picture, 'boat,ship,sea'] },
    { typed: ['masters', 'shows', picture, 'none', 'too short'] },
    { typed: ['masters', 'shows', picture, 'none'] },
    { typed: ['masters', 'shows', 'no/such.png', 'boat'] },
    { typed: ['masters', 'seen', picture, 'answer.txt'], before: { 'answer.txt': answer } },
    { typed: ['masters', 'without', picture, 'boat', '2', 'the rope is under water here, as ordered'] },
    { typed: ['masters', 'without', picture, 'boat', '1', 'no hull'] },
    { typed: ['masters', 'without', picture, 'boat', '7', 'there is no such thing at all'] },
    { typed: ['masters', 'seen', picture, 'empty.txt'], before: { 'empty.txt': ' \n' } },
    { typed: ['masters', 'seen', picture, 'none.txt'] },
    { typed: ['masters', 'seen', picture, 'nonsense.txt'], before: { 'nonsense.txt': 'I see a boat.' } },
    { typed: ['masters', 'seen', picture], wanted: {} },
    { typed: ['masters', 'seen', picture, 'all.txt'], before: { 'all.txt': 'boat 1 yes | x\nboat 2 yes | y\nquay 1 yes | z' } },
    { typed: ['masters', 'seen', film, 'answer.txt'], before: { [film]: clip() } },
    { typed: ['masters', 'without', film, 'boat', '2', 'the rope is under water here, as ordered'] },
    { typed: ['masters', 'shows', film, 'boat'] },
    { typed: ['masters', 'shows', film, 'none', 'nothing of the boat or the quay is in it'] },
    { typed: ['masters', 'shows', picture.replace('PNG', 'mov'), 'boat'], before: { [picture.replace('PNG', 'mov')]: 'no film at all' }, wanted: {} },
    { typed: ['masters', 'seen', picture, 'all.txt'], before: { [`${m}/checked/old-name-${mark('a picture')}.json`]: '{"file": "x", "shows": ["boat"], "seen": {}, "without": {}}' } },
    { typed: ['masters', 'seen', picture, 'all.txt'], before: { [`${m}/checked/old-name-${mark('a picture')}.json`]: '{broken' }, wanted: { stderr: 'a broken record is told as such, where the Python fell over it' } },
    { typed: ['masters', 'shows'], before: { [`${m}/boat.md`]: null } },
    { typed: ['masters', 'what'] },
    { typed: ['masters', '--help'] },
  ];
};
export default runs;

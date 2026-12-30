import { areaNames, page, pieceNames, verdictsOf } from '../../../core/production.ts';
import { sentFiles } from './named.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const film = `${p.paths.output}/${area}/${pieceNames(p, area)[0]}/fall-1.mp4`;
  const beside = `${p.paths.output}/loose.PNG`;
  const known = sentFiles(p)[0] ?? film;
  return [
    { typed: ['verdict'] },
    { typed: ['verdict', film, 'liked', '  the rope "goes"\n first ', '--about', 'sound, sound,', '--title', 'The fall'], before: { [film]: 'a film', [beside]: 'a picture', 'sketch.jpg': 'a sketch' } },
    { typed: ['verdict', film, 'refused', 'Nein, viel zu schön — 太快了', '--by', 'said on "the phone"', '--picture', 'sketch.jpg', '--picture', beside] },
    { typed: ['verdict', film.replaceAll('/', '\\'), 'loved'] },
    { typed: ['verdict', film, 'loved', 'x', '--about=nobody,none,sound'] },
    { typed: ['verdict', beside, 'mixed', 'it lies in no area'] },
    { typed: ['verdict', film, '--heart'] },
    { typed: ['verdict', beside, 'loved', 'with a heart', '--heart'], wanted: { files: 'the copy of a loved file has its ending in small letters, as the site always wrote it' } },
    { typed: ['verdict', known, '--heart'] },
    { typed: ['verdict', film, '--heart'], before: { [film]: 'another film' } },
    { typed: ['verdict', film] },
    { typed: ['verdict', film, 'great', 'x'] },
    { typed: ['verdict', film, 'loved', 'a', 'b'] },
    { typed: ['verdict', film, 'loved', '--by'] },
    { typed: ['verdict', film, 'loved', '-- a sentence that begins like an option'] },
    { typed: ['verdict', film, 'loved', '-3'] },
    { typed: ['verdict', 'no/such/file.mp4', 'loved'] },
    { typed: ['verdict', '../../outside.mp4', 'loved'] },
    { typed: ['verdict', film, 'loved', 'x', '--picture', 'none.jpg'] },
    { typed: ['verdict', film, 'liked', 'a page without its end'], before: { [verdictsOf(p, area)]: page(p, verdictsOf(p, area)).trimEnd().replaceAll('\n', '\r\n') } },
    { typed: ['verdict', film, '--heart'], before: { [p.pages.hearts]: '[{"file": 1}' }, wanted: { stderr: 'a broken list of hearts is told as such: the words of the site' } },
    { typed: ['verdict'] },
  ];
};
export default runs;

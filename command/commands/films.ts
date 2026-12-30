import { fixed } from '../../core/formats/numbers.ts';
import { Refused } from '../../core/refused.ts';
import * as looking from '../../core/rules/looking.ts';
import { number, oneOf, option, some, whole, word } from '../args.ts';
import { commandAnywhere, type World } from '../command.ts';
import { beside } from '../video/beside.ts';
import { join } from '../video/join.ts';
import { lookOver } from '../video/look-over.ts';
import { sheet } from '../video/sheet.ts';
import { strips } from '../video/strips.ts';

const about = `    greenlight films join out/%04d.png sound.wav film.mp4 --fps 24    pictures and sound become a film; refused when the sound has no room
    greenlight films sheet film.mp4 sheet.jpg                         the whole film in one picture
    greenlight films look-over film.mp4                               black, frozen, jumping light, flashes, loudness
    greenlight films beside loved.mp4 new.mp4 beside.jpg              what does the old one have that the new one lost?
    greenlight films strips film.mp4 FOLDER                           one strip for each scene, to study how a film is made

\`join\` takes \`-\` in place of the sound for a silent film.`;

/** how many files each takes */
const FILES = { join: 3, sheet: 2, 'look-over': 1, beside: 3, strips: 2 } as const;
type Way = keyof typeof FILES;

export default commandAnywhere({
  about,
  takes: {
    does: word('', oneOf(Object.keys(FILES) as Way[])),
    files: some(),
    fps: option('', number),
    moments: option('pictures on a sheet', whole),
    cut: option('strips: lower finds more cuts', number),
  },
  run(world, { does, files, fps = 24, moments = 12, cut = 0.35 }) {
    if (files.length !== FILES[does]) throw new Refused(`\`films ${does}\` takes ${FILES[does]} files. greenlight help films`);
    const { run, say } = world;
    const [first, second, third] = files;
    switch (does) {
      case 'join': return say(join(run, first, second === '-' ? '' : second, third, fps).join('\n'));
      case 'sheet': return say(sheet(run, first, second, moments));
      case 'beside': return say(beside(run, first, second, third));
      case 'strips': return tellStrips(world, first, second, cut);
      case 'look-over': return tellWhatIsSeen(world, first);
    }
  },
});

/** Each strip is told as soon as it is there. */
function tellStrips({ run, say }: World, film: string, folder: string, level: number): void {
  for (const [from, to, out] of strips(run, film, folder, level)) say(`${seconds(from)} to ${seconds(to)} s  ${out}`);
}
const seconds = (at: number): string => fixed(at, 2).padStart(7);

function tellWhatIsSeen({ run, say }: World, film: string): number {
  const found = lookOver(run, looking, film);
  say(found.map(([good, said]) => `${good ? 'well' : 'LOOK'}  ${said}`).join('\n'));
  say('Now watch it whole, at its size. A machine does not know whether it is worth seeing.');
  return found.every(([good]) => good) ? 0 : 1;
}

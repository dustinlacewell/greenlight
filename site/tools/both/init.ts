import type { Run, Runs } from './runs.ts';

const FALLS = 'a file where the folder shall be is told in a sentence, where the Python falls with its trace';

const runs: Runs = (): Run[] => [
  { typed: ['init', 'new-film'] },
  { typed: ['init', 'new-film'] },
  { typed: ['init', 'new-film', '--name', 'again'] },
  { typed: ['init', '.'] },
  { typed: ['init', 'sub/deeper/film', '--name', 'Der Film — schön "leise" {name} $& 🙂'] },
  { typed: ['init', 'empty-name', '--name', ''] },
  { typed: ['init', 'dotted/./x/../film/', '--name=Lower'] },
  { typed: ['init', 'begun'], before: { 'begun/studio/vision/the-work.md': 'mine\r\n', 'begun/.gitignore': 'mine too', 'begun/studio/areas/x/y.md': 'an area' } },
  { typed: ['init', 'half'], before: { 'half/studio/words.md': 'my words', 'half/studio/vision/the-work.md': '# The work\n\nNothing yet.' } },
  { typed: ['init', 'a-file'], before: { 'a-file': 'a file' }, wanted: { stderr: FALLS } },
  { typed: ['init'] },
  { typed: ['init', 'x', 'y'] },
  { typed: ['init', 'x', '--name'] },
  { typed: ['init', '--help'] },
];
export default runs;

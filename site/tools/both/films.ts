import { clip } from './clip.ts';
import type { Run, Runs } from './runs.ts';

const runs: Runs = (): Run[] => {
  const loved = clip(2);
  return [
    { typed: ['films', 'sheet', 'a.mp4', 'sheet.jpg'], before: { 'a.mp4': loved, 'b.mp4': clip(1, false), 'no.mp4': 'no film' } },
    { typed: ['films', 'sheet', 'a.mp4', 'six.jpg', '--moments', '6'] },
    { typed: ['films', 'beside', 'a.mp4', 'b.mp4', 'beside.jpg'] },
    { typed: ['films', 'look-over', 'a.mp4'] },
    { typed: ['films', 'look-over', 'b.mp4'] },
    { typed: ['films', 'strips', 'a.mp4', 'strips'] },
    { typed: ['films', 'strips', 'b.mp4', 'deep/strips', '--cut', '0.01'] },
    { typed: ['films', 'sheet', 'a.mp4', 'frames/0001.jpg', '--moments', '1'], before: { 'frames/.keep': '' } },
    { typed: ['films', 'join', 'frames/%04d.jpg', '-', 'joined.mp4'] },
    { typed: ['films', 'join', 'frames/%04d.jpg', 'a.mp4', 'loud.mp4', '--fps', '12'] },
    { typed: ['films', 'join', 'none/%04d.png', '-', 'joined.mp4'] },
    { typed: ['films', 'sheet', 'no.mp4', 'x.jpg'] },
    { typed: ['films', 'look-over', 'none.mp4'] },
    { typed: ['films', 'sheet', 'a.mp4'] },
    { typed: ['films', 'join', 'a', 'b'] },
    { typed: ['films', 'cut', 'a.mp4'] },
    { typed: ['films', 'sheet'] },
    { typed: ['films', 'sheet', 'a.mp4', 'x.jpg', '--moments', 'many'] },
    { typed: ['films', '-h'] },
  ];
};
export default runs;

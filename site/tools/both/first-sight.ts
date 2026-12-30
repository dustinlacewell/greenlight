import { areaNames, page, pieceNames } from '../../../core/production.ts';
import { clip } from './clip.ts';
import type { Run, Runs } from './runs.ts';

const answer = (who: string): string => `## ${who}\r\nA boat lies in the mud, a rope goes tight and it tips over, slowly, to one side. It is about the tide that goes. I was never lost — schön. Nothing seemed wrong.\r\n# The hull stays.\n`;

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const home = `${p.paths.output}/${area}/${pieceNames(p, area)[0]}`;
  const [film, later, picture] = [`${home}/both-1.mp4`, `${home}/later.webm`, `${home}/both.PNG`];
  const strangers = `${p.paths.departments}/production/checks/strangers.md`;
  const long = 'word '.repeat(41);
  const meant = (file: string, ...words: string[]): Run => ({ typed: ['first-sight', file, 'meant', ...words] });
  const step = (...words: string[]): Run => ({ typed: ['first-sight', film, ...words] });
  const reader = (word: string): string => `Person 1 saw it.\n**WORD: ${word}**\nNOBODY SAW: the rope\n`;
  const settings = (count: number): string => JSON.stringify({ ...JSON.parse(page(p, 'greenlight.json')), strangers: count });
  return [
    { typed: ['first-sight', film], before: { 'one.txt': answer('One'), 'short.txt': 'a boat', 'empty.txt': ' \n' } },
    { typed: ['first-sight', film, 'show'] },
    meant(later, ' A boat   tips ', 'water — "still"', 'the lamp'),
    { typed: ['first-sight', later] },
    meant(film, 'A boat tips', 'water'),
    meant(film),
    meant(film, long, 'b', 'c'),
    { typed: ['first-sight', film, 'show'], before: { [film]: clip(2), [picture]: 'a picture' } },
    meant(film, 'A boat tips over', 'water', 'the lamp'),
    step(),
    step('said', 'one.txt'),
    step('show'),
    step('said', 'short.txt'),
    step('said', 'empty.txt'),
    step('said', 'none.txt'),
    step('said'),
    step('judged', 'one.txt'),
    step('said', 'one.txt'),
    step(),
    step('said', 'one.txt'),
    step('said', 'one.txt'),
    step('said', 'one.txt'),
    step(),
    meant(film, 'A boat tips', 'water', 'the lamp'),
    step('goes', 'the rope comes in the next piece anyway'),
    step('judged', 'short.txt'),
    { ...step('judged', 'reader.txt'), before: { 'reader.txt': reader('Partly') } },
    step('judged', 'reader.txt'),
    step('show'),
    step('goes', 'the', 'rope'),
    step('goes', 'the rope comes', 'in the next piece anyway'),
    step(),
    { typed: ['first-sight', film], before: { [film]: clip(1, false) } },
    step('said', 'one.txt'),
    step('show'),
    { ...step('said', 'one.txt'), before: { 'greenlight.json': settings(1), [strangers]: '# Ours\n\n## Stranger\nLook: {files} {meant}\n\n## Reader\n{meant}\n---\n{answers}\n\n## How to ask\nsomebody from the street\n## First sheet\nOne: {files}\n' } },
    step('show'),
    step('said', 'one.txt'),
    { ...step('judged', 'reader.txt'), before: { 'reader.txt': reader('no') } },
    { typed: ['first-sight', picture, 'look'] },
    { typed: ['first-sight', `${home}/none.png`, 'look'] },
    { typed: ['first-sight', picture] },
    { typed: ['first-sight', picture, 'meant', 'a lamp', 'b', 'c'] },
    { typed: ['first-sight', '../outside.mp4'] },
    { typed: ['first-sight', film, 'show'], before: { [film]: 'no film at all' } },
    { typed: ['first-sight', film, 'watch'] },
    { ...step('show', 'now'), wanted: { stderr: 'a word too many is refused in a sentence, where the Python fell over it', code: 'it is a wrong call, so it leaves with 2' } },
  ];
};
export default runs;

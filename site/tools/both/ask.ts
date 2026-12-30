import { areaNames, page, pieceNames } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const { questions } = p.pages;
  const two = ['Never', 'Yes, at the end', '--pick', '1'];
  const old = `${page(p, questions).replace(/\n*$/, '')}`.replaceAll('\n', '\r\n');
  const half = '# Questions\n\n## 2027-01-01 10:00 | q-half\n- **question:** Is this one?\n';
  return [
    { typed: ['ask'] },
    { typed: ['ask', '  Does the sea\n come back? größer 海 $& ', ...two] },
    { typed: ['ask', 'Which light?', 'warm', 'cold', '--pick=2', '--about', area] },
    { typed: ['ask', 'Which rope?', 'thick', 'thin', '--pick', '2', '--about', `${place.replace('/', '\\')}`, '--picture', 'sketch.png'], before: { 'sketch.png': 'a sketch' } },
    { typed: ['ask', 'Which?', 'a', 'b', '--pick', '1', '--about', '-'] },
    { typed: ['ask'] },
    { typed: ['ask', 'Which?', 'a', 'b'] },
    { typed: ['ask', 'Which?', 'a'] },
    { typed: ['ask', 'Which?', 'a', '', '--pick', '1'] },
    { typed: ['ask', 'Which?', 'a', 'b', '--pick', '3'] },
    { typed: ['ask', 'Which?', 'a', 'b', '--pick', '1', '--about', 'nowhere'] },
    { typed: ['ask', 'Which?', 'a', 'b', '--pick', '1', '--about', ''] },
    { typed: ['ask', 'Which?', 'a', 'b', '--pick', '1', '--picture', 'no.png'] },
    { typed: ['ask', 'On a page without its end?', 'a', 'b', '--pick', '1'], before: { [questions]: old } },
    { typed: ['ask'] },
    { typed: ['ask', 'The first of all?', 'a', 'b', '--pick', '1'], before: { [questions]: null } },
    { typed: ['ask'], before: { [questions]: '' } },
    { typed: ['ask'], before: { [questions]: half }, wanted: { stdout: 'a question without two answers to press is none, as the site reads the page' } },
  ];
};
export default runs;

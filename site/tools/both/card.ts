import type { Run, Runs } from './runs.ts';

/** Only what can be asked while nobody is in the line. That it lets one in after the other stands in test/card. */
const LINE = 'cache/greenlight/queue/card';
const HALF = 'half a line in the log is left out, where the Python falls with its trace';
const NO_WORD_HELD = { stdout: 'the line asks nobody how long they will hold the card, so it holds nobody to it' };
const TOLD_AS_WRONG = { stderr: 'how it is called is told by the usage of the command', code: 'a call that lacks a word is a wrong use, and leaves with 2' };

const runs: Runs = (p, now) => {
  const seconds = +now / 1000;
  const row = (who: string, ago: number, held: number, more: object = {}): string => JSON.stringify({ who, what: 'a still', began: seconds - ago, waited: 2.5, held, end: 'done', ...more });
  const log = [
    ...Array.from({ length: 32 }, (_, k) => row(`maker-${k}`, 90_000 - 100 * k, 0.5 + k)),
    row('light', 7000, 4000), row('Zoë', 2000, 100, { end: 'failed' }), '', row('sound', 1000, 61, { said: 5, broken: true }), row('light', 500, 12.5, { said: 2.5, end: 'died' }),
  ].join('\n');
  const broken = `${log}\n{"half a line\n${row('late', 100, 5)}\n`;
  const status = (more: Partial<Run> = {}, ...line: string[]): Run => ({ typed: ['card', 'status', ...line], ...more });
  const wrong = (...typed: string[]): Run => ({ typed: ['card', ...typed], wanted: TOLD_AS_WRONG });
  return [
    { typed: ['help', 'card'] },
    { typed: ['card', '--help'] },
    { typed: ['card', 'log'] },
    status(),
    status({}, '--line', 'editor'),
    { typed: ['card', 'log'], before: { [`${LINE}/log.txt`]: `${log}\n` }, wanted: NO_WORD_HELD },
    { typed: ['card', 'log'], before: { [`${LINE}/log.txt`]: log.replaceAll('\n', '\r\n') }, wanted: NO_WORD_HELD },
    status({ before: { [`${LINE}/log.txt`]: log } }),
    { typed: ['card', 'log'], before: { [`${LINE}/log.txt`]: broken }, wanted: { stdout: HALF, stderr: HALF, code: HALF } },
    { typed: ['card', 'log', '--line', 'editor'] },
    { typed: ['card'] },
    { typed: ['card', 'draw'] },
    { typed: ['card', 'status', '--fast'] },
    { typed: ['card', 'run', 'light', 'a still'] },
    { typed: ['card', 'run', 'light', 'a still', '--'] },
    { typed: ['card', 'run', 'light', 'a still', '--quick'] },
    wrong('run'),
    wrong('run', 'light', '--', 'python'),
    wrong('run', 'light', 'a still', 'render.py', '--', 'python'),
    wrong('send', 'light', 'a still'),
    { typed: ['card', 'send', 'light', 'a still', 'no/such.py', '--only-look'] },
  ];
};
export default runs;

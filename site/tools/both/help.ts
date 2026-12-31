import type { Runs } from './runs.ts';

/** What is said before any command is reached. The call is typed without a name, so this file is found under `help`. */
const MORE = 'the overview names `elements`, `peer` and `talk`, which the Python never got';

const runs: Runs = () => [
  { typed: [], wanted: { stdout: MORE } },
  { typed: ['help'], wanted: { stdout: MORE } },
  { typed: ['help', 'no-such-thing'], wanted: { stdout: MORE } },
  { typed: ['version'] },
  { typed: ['--version'] },
  { typed: ['bord'], wanted: { stderr: MORE } },
];
export default runs;

/** Calls `greenlight card` as command/commands/card.ts does, for the tests:   node card.ts ARGS     ARGS: `CardArgs` as JSON */
import { run } from '../../../card/command.ts';
import { findProduction } from '../../../core/production.ts';
import { Refused } from '../../../core/refused.ts';

try { process.exitCode = await run(findProduction(), { command: [], ...JSON.parse(process.argv[2]) }); } catch (e) {
  if (!(e instanceof Refused)) throw e;
  process.stderr.write(`${e.message}\n`);
  process.exitCode = 1;
}

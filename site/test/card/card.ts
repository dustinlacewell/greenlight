/** Calls `greenlight card` as command/commands/card.ts does, for the tests:   node card.ts ARGS     ARGS: `CardArgs` as JSON */
import { existsSync } from 'node:fs';
import { run } from '../../../card/command.ts';
import { findProduction } from '../../../core/production.ts';
import { Refused } from '../../../core/refused.ts';

const args = JSON.parse(process.argv[2]);
/** Windows lets no test type Ctrl-C into another program, so a file `ctrl-c-WHO` stands for it. */
const looks = setInterval(() => { if (existsSync(`ctrl-c-${args.who}`)) { clearInterval(looks); process.emit('SIGINT'); } }, 25).unref();
try { process.exitCode = await run(findProduction(), { command: [], ...args }); } catch (e) {
  if (!(e instanceof Refused)) throw e;
  process.stderr.write(`${e.message}\n`);
  process.exitCode = 1;
}

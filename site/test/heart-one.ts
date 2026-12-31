/** The command's half of race.test.ts: a heart for the file named on each line, as `greenlight verdict FILE --heart` gives it. */
import { createInterface } from 'node:readline';
import { main } from '../../command/main.ts';

console.log('done');
for await (const file of createInterface({ input: process.stdin })) {
  const code = await main(['verdict', file, '--heart'], {
    now: () => new Date(), env: process.env, folder: process.cwd(), run: () => { throw new Error('nothing is to be started'); }, pause: async () => {}, input: async () => '', say: () => {}, warn: console.error,
  });
  console.log(code ? `failed ${code}` : 'done');
}

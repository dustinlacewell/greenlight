/** One of the programs of command/feed.test.ts: posts its takes into the feed of the production it stands in. */
import { main } from '../../command/main.ts';

const [, , place, who, count] = process.argv;
for (let k = 0; k < +count; k++) {
  const code = await main(['feed', 'post', place, who, 'test', '-', `This is take number ${k}.`], {
    now: () => new Date(), env: {}, folder: process.cwd(), run: () => { throw new Error('nothing is to be started'); }, pause: async () => {}, input: async () => '', say: () => {}, warn: console.error,
  });
  if (code) process.exit(code);
}

import { first, flat } from '../../core/formats/text.ts';
import { Refused } from '../../core/refused.ts';
import { maybe } from '../args.ts';
import { command } from '../command.ts';
import { lineOf, openLines } from '../open-lines.ts';

const about = `    greenlight answer                        every open line with its sign
    greenlight answer SIGN "what came of it"

To a department's request the answer begins with \`changed: FILE\`, \`refused: why\`, \`waits: on whom\` or \`let go: why\`.`;

export default command({
  about,
  takes: { sign: maybe(), words: maybe() },
  async run(desk, { sign, words }) {
    const lines = openLines(desk);
    if (!sign) {
      desk.say(lines.length ? lines.map(lineOf).join('\n') : 'Nothing waits for an answer.');
      return;
    }
    const [hit, ...more] = lines.filter((line) => line.sign === sign);
    if (!hit) throw new Refused(`No open line has the sign ${sign}.`);
    if (more.length) throw new Refused(`${more.length + 1} lines have the sign ${sign}; answer the older one by hand.`);
    const came = flat(words ?? '');
    if (!came) throw new Refused('What came of it? greenlight answer SIGN "..."');
    await hit.close(came);
    desk.say(`answered: ${first(hit.text, 100)}`);
  },
});

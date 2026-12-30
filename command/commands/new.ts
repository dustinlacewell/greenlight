import { flat } from '../../core/formats/text.ts';
import type { Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { oneOf, word } from '../args.ts';
import { command } from '../command.ts';
import { area, department, master, piece, stock } from '../laid.ts';

const about = `    greenlight new area harbour "The sea goes out and does not come back."
    greenlight new piece harbour/first-boat "A rope goes tight, and a boat lies down on its side."
    greenlight new department puppets "How does a thing without a face show what it wants?"
    greenlight new stock sound/rope-goes-tight "a rope that goes tight in half a second"
    greenlight new master boat "the boat that lies down in the mud"`;

const KINDS = ['area', 'piece', 'department', 'stock', 'master'] as const;

export default command({
  about,
  takes: { kind: word('', oneOf(KINDS)), name: word('small letters, digits, dashes'), sentence: word('what it is, in one plain sentence') },
  async run({ production, say }, { kind, name, sentence }) {
    const wanted = kind === 'piece' || kind === 'stock' ? 2 : 1;
    const parts = name.split('/');
    if (parts.length !== wanted || !parts.every((part) => /^[a-z0-9][a-z0-9-]*$/.test(part))) {
      throw new Refused(`A name is made of small letters, digits and dashes${wanted === 2 ? '; here two of them: AREA/PIECE or KIND/NAME.' : '.'}`);
    }
    const made = await LAY_DOWN[kind](production, name, flat(sentence));
    say(made.map((path) => `laid down: ${path}`).join('\n'));
  },
});

type LayDown = (p: Production, name: string, sentence: string) => string[] | Promise<string[]>;
const LAY_DOWN: Record<(typeof KINDS)[number], LayDown> = { area, piece, department, stock, master };

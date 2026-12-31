import type { Kit, Laid } from '../../core/formats/kits.ts';
import { Refused } from '../../core/refused.ts';
import { flag, word } from '../args.ts';
import { command } from '../command.ts';
import { openKit, PAGE } from '../kits.ts';
import { takeIn } from '../taking.ts';

const about = `    greenlight take-in KIT --look      say what would happen, and write nothing
    greenlight take-in KIT             do it; KIT is a folder with a kit.json

Parts go into the stock, guides into the handbooks of the departments. Nothing of a kit is run, and no file of yours is written over:
what is left alone is named at the end, and the command then leaves with code 1. Call it again with a later version of the same kit:
it brings what is new, and leaves alone what you have changed since.`;

export default command({
  about,
  takes: { kit: word('the folder of the kit'), look: flag('only say what would happen') },
  async run(desk, args) {
    const { kit, files } = openKit(args.kit, desk.folder);
    if (!files.length) throw new Refused(`${PAGE} leaves nothing to take in.`);
    return takeIn(desk, {
      list: kit.name, version: kit.version, files, title: (before) => titled(kit, before) + (kit.what ? `: ${kit.what}` : ''),
      from: 'kit',
      next: () => [kit.next ? `Next: ${kit.next}` : 'Next: greenlight find "what you want to make"'],
    }, args.look);
  },
});

function titled({ name, version }: Kit, before: Laid): string {
  const now = `The kit ${name}${version ? `, version ${version}` : ''}`;
  return now + (before.version && before.version !== version ? ` (you had ${before.version})` : '');
}

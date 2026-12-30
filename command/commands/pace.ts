import { existsSync } from 'node:fs';
import { fixed } from '../../core/formats/numbers.ts';
import { top } from '../../core/formats/pages.ts';
import { clockText } from '../../core/formats/times.ts';
import { at } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { follows, spoken } from '../../core/rules/pace.ts';
import { appendLine } from '../../core/store/append.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { maybe, number } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { weekNow } from '../week.ts';

const about = `    greenlight pace           asks what the site last heard of the plan, writes a row and says what follows
    greenlight pace 41        41 per cent of the week is used: for when the site doesn't know it

The line is that of week.starts and week.ends in greenlight.json; without them, of the week the plan itself counts.`;

const TITLE = `${top("how much of the week's budget is used", 'raw', 'recorded', 'written by greenlight pace', 'Pace')}`
  + '| when | used | line | what follows |\n|---|---|---|---|\n';

export default command({
  about,
  takes: { used: maybe('', number, { shown: 'PER_CENT' }) },
  async run(desk, { used }) {
    const { heard, line } = weekNow(desk);
    if (line === undefined) throw new Refused('No week is set. Write week.starts and week.ends into greenlight.json: "2027-03-01 09:00"');
    if (used === undefined) {
      if (!heard) return desk.say(`${fixed(line, 0)} per cent should be used by now.`);
      desk.say(spoken(heard, line).join('\n'));
    }
    const share = used ?? heard!.week.used;
    const what = follows(share, line, heard);
    await writeRow(desk, share, line, what);
    desk.say(`${fixed(share, 0)} per cent used, the line stands at ${fixed(line, 0)}: ${what}`);
  },
});

async function writeRow({ production: p, now }: Desk, used: number, line: number, what: string): Promise<void> {
  const full = at(p, p.pages.pace);
  if (!existsSync(full)) await changePage(full, TEXT, (text) => text || TITLE);
  appendLine(full, `| ${clockText(now())} | ${fixed(used, 0)} % | ${fixed(line, 0)} % | ${what} |`);
}

import { isJobName } from '../../core/formats/board.ts';
import { count } from '../../core/formats/pages.ts';
import { byName } from '../../core/formats/text.ts';
import { at, departmentNames, page, placeNamed } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { fitted, roomFor } from '../../core/rules/handover.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { option, some, word } from '../args.ts';
import { noteBegun, UNFILLED } from '../begun.ts';
import { command } from '../command.ts';
import { follow } from '../feeds.ts';
import { PARTS } from '../handing.ts';
import { materialsFor } from '../materials.ts';
import { lookAgain } from '../peers.ts';

const about = `    greenlight begin JOB AREA/PIECE DEPARTMENT [DEPARTMENT ...]
    greenlight begin JOB - production          work on the production itself

    greenlight begin JOB AREA/PIECE DEPARTMENT --for "a wet rope that creaks under load"

It is the first thing every maker runs. Whole stands there what the job must keep to; what may help it is a list: the pages, tools, stock parts, masters and known faults that are relevant to the task, each with the line to open it at. They are searched with what the board says the job hands over, what the piece says it is, and your words behind --for. A copy lies in the cache, for a window that cuts long texts off. The review gate stays shut for a job that never began.`;

export default command({
  about,
  takes: {
    job: word('a name nobody used before: small letters, digits, dashes'),
    place: word('AREA/PIECE, AREA, or - for the production itself'),
    departments: some('', undefined, { shown: 'department' }),
    for: option('the task in your own words, to search the materials with', undefined, { shown: 'WORDS' }),
  },
  async run(desk, { job, place, departments: called, for: task }) {
    const { production: p, say } = desk;
    if (!isJobName(job)) throw new Refused('A job has a name of small letters, digits and dashes: boat-sound');
    const where = placeNamed(p, place);
    const departments = [...new Set(called)];
    const known = departmentNames(p);
    const unknown = departments.filter((d) => !known.includes(d)).sort(byName);
    if (unknown.length) throw new Refused(`No department ${unknown.join(', ')}. There are: ${known.join(', ')}`);
    if (where !== '-' && page(p, p.pages.work).includes(UNFILLED)) {
      throw new Refused(`Nobody has said yet what this film is. First fill in ${p.pages.work} with ${p.settings.patron}.`);
    }
    await noteBegun(desk, job, where, departments);
    if (where !== '-') await follow(desk, job, where, departments);
    if (where !== '-') for (const line of await lookAgain(desk)) desk.warn(line);
    const lists = await materialsFor(p, job, where, departments, task);
    const text = fitted(PARTS.flatMap((part) => part({ production: p, job, where, departments, lists })), roomFor(departments.length));
    const copy = `${p.pages.own}/begin/${job}.txt`;
    writeWhole(at(p, copy), `${text}\n`);
    // Claude Code cuts what a command says after so many signs, and the middle would be lost.
    if (text.length > (Number(desk.env['BASH_MAX_OUTPUT_LENGTH']) || Infinity)) return say(`${count(text)} words, more than a command may say here. Open ${copy} and read it whole, to its end, before you do anything.`);
    say(`${count(text)} words. Does your window cut them off? The whole text lies in ${copy}: read it there to its end.\n`);
    say(text);
  },
});

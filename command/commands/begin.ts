import { isJobName } from '../../core/formats/board.ts';
import { count } from '../../core/formats/pages.ts';
import { byName } from '../../core/formats/text.ts';
import { at, departmentNames, page, placeNamed } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { some, word } from '../args.ts';
import { noteBegun, UNFILLED } from '../begun.ts';
import { command } from '../command.ts';
import { follow } from '../feeds.ts';
import { PARTS } from '../handing.ts';

const about = `    greenlight begin JOB AREA/PIECE DEPARTMENT [DEPARTMENT ...]
    greenlight begin JOB - production          work on the production itself

It is the first thing every maker runs. It is long: a copy lies in the cache, for a window that cuts long texts off. The review gate stays shut for a job that never began.`;

export default command({
  about,
  takes: {
    job: word('a name nobody used before: small letters, digits, dashes'),
    place: word('AREA/PIECE, AREA, or - for the production itself'),
    departments: some('', undefined, { shown: 'department' }),
  },
  async run(desk, { job, place, departments }) {
    const { production: p, say } = desk;
    if (!isJobName(job)) throw new Refused('A job has a name of small letters, digits and dashes: boat-sound');
    const where = placeNamed(p, place);
    const known = departmentNames(p);
    const unknown = [...new Set(departments)].filter((d) => !known.includes(d)).sort(byName);
    if (unknown.length) throw new Refused(`No department ${unknown.join(', ')}. There are: ${known.join(', ')}`);
    if (where !== '-' && page(p, p.pages.work).includes(UNFILLED)) {
      throw new Refused(`Nobody has said yet what this film is. First fill in ${p.pages.work} with ${p.settings.patron}.`);
    }
    await noteBegun(desk, job, where, departments);
    if (where !== '-') await follow(desk, job, where, departments);
    const text = PARTS.flatMap((part) => part({ production: p, job, where, departments })).join('\n');
    const copy = `${p.pages.own}/begin/${job}.txt`;
    writeWhole(at(p, copy), `${text}\n`);
    say(`${count(text)} words. Does your window cut them off? The whole text lies in ${copy}: read it there to its end.\n`);
    say(text);
  },
});

import { isJobName, jobLine, jobs, PARKED, runs, withStage } from '../../core/formats/board.ts';
import { top } from '../../core/formats/pages.ts';
import { flat } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, page, placeNamed } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { any } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { standingOf } from '../jobs.ts';

const about = `    greenlight board                                             what runs, and what is late
    greenlight board add JOB AREA/PIECE MINUTES "what it hands over"
    greenlight board JOB taken|back|dropped|waits|parked         the job's new stage; any other words mean it runs`;

const TITLE = `${top('every job in hand, who has it, when it began, how many minutes it may take', 'raw', 'checked', 'written by greenlight board', 'The board')}`
  + '| place | stage | who | began | minutes | what it hands over |\n|---|---|---|---|---|---|\n';

export default command({
  about,
  takes: { words: any('', undefined, { shown: 'add JOB PLACE MINUTES WHAT | JOB STAGE' }) },
  run(desk, { words: [job, ...words] }) {
    if (!job) return show(desk);
    if (job === 'add') return add(desk, words);
    if (words.length !== 1) throw new Refused('greenlight board JOB STAGE');
    return move(desk, job, words[0]);
  },
});

function show(desk: Desk): void {
  const { production: p, say } = desk;
  const listed = jobs(page(p, p.pages.board));
  const running = listed.filter(runs);
  for (const job of running) say(`${job.who} at ${job.place}, ${job.stage}${standingOf(desk, job)}: ${job.handsOver}`);
  if (!running.length) say('Nothing runs.');
  for (const job of listed) if (job.stage === PARKED) say(`${job.who} at ${job.place}, parked: ${job.handsOver}`);
}

async function add({ production: p, now, say }: Desk, [job = '', place = '', minutes = '', ...handsOver]: string[]): Promise<void> {
  if (!handsOver.length || !/^\d+$/.test(minutes) || !isJobName(job)) throw new Refused('greenlight board add JOB AREA/PIECE MINUTES "what it hands over"');
  const row = jobLine({ place: placeNamed(p, place), stage: 'at work', who: job, began: clockText(now()), minutes: Number(minutes), handsOver: flat(handsOver.join(' ')) });
  await changePage(at(p, p.pages.board), TEXT, (text) => {
    if (jobs(text).some((j) => j.who === job)) throw new Refused(`\`${job}\` stands on the board already. A name is never used twice.`);
    return `${(text || TITLE).replace(/\n+$/, '')}\n${row}\n`;
  });
  say(`${job} is on the board. The first line of its brief: greenlight begin ${job} ${place} DEPARTMENT`);
}

async function move({ production: p, now, say }: Desk, job: string, stage: string): Promise<void> {
  await changePage(at(p, p.pages.board), TEXT, (text) => {
    const moved = withStage(text, job, flat(stage).replaceAll('|', '/'), clockText(now()));
    if (moved === undefined) throw new Refused(`\`${job}\` is not on the board.`);
    return moved;
  });
  say(`${job}: ${stage}`);
}

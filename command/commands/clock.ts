import { statfsSync } from 'node:fs';
import { begun } from '../../core/formats/begun.ts';
import { jobs, PARKED, runs } from '../../core/formats/board.ts';
import { newestGate } from '../../core/formats/gates.ts';
import { fixed } from '../../core/formats/numbers.ts';
import { questions } from '../../core/formats/questions.ts';
import { clockText, minutesBetween, when } from '../../core/formats/times.ts';
import { wants } from '../../core/formats/wants.ts';
import { pieces } from '../../core/formats/way.ts';
import { areaNames, counts, departmentNames, journalOf, page, wayOf } from '../../core/production.ts';
import { linesOf } from '../also.ts';
import { flag } from '../args.ts';
import { NOBODY, UNFILLED } from '../begun.ts';
import { command, type Desk } from '../command.ts';
import { handIns } from '../hand-ins.ts';
import { standingOf } from '../jobs.ts';
import { lineOf, openLines } from '../open-lines.ts';
import { examOwed, jobsOf } from '../unready.ts';
import { waiting } from '../waiting.ts';
import { standing } from '../week.ts';

const about = `    greenlight clock          twelve lines of each kind at most
    greenlight clock --all    every line`;

/** minutes */
const AN_HOUR = 60;
/** GB */
const FULL = 40;
/** lines of one kind: a longer list is not read */
const MOST = 12;

export default command({
  about,
  takes: { all: flag('every line, however many') },
  run(desk, { all }) {
    const { production, now, say } = desk;
    say(`${production.settings.name}, ${clockText(now())}`);
    const parts = partsOf(desk).filter(([, lines]) => lines.length);
    for (const [title, lines] of parts) {
      const shown = all ? lines : lines.slice(0, MOST);
      say([`\n${title}`, ...shown.map((line) => `  ${line}`)].join('\n'));
      if (lines.length > shown.length) say(`  and ${lines.length - shown.length} more: greenlight clock --all`);
    }
    if (!parts.length) say('Nothing waits for you. What can the patron look at in an hour that they cannot see now?');
    say(`\nThen answer in writing: greenlight gate hour ${clockText(now()).slice(5, 13).replace(' ', '-')}`);
  },
});

type Part = [title: string, lines: string[]];
function partsOf(desk: Desk): Part[] {
  const { production: p, now } = desk;
  const board = jobs(page(p, p.pages.board));
  const open = openLines(desk);
  const patron = p.settings.patron.toUpperCase();
  const since = (at: string): boolean => counts(p, at, now());
  return [
    ['TO BEGIN WITH', beginning(desk)],
    [`${patron} SPOKE. When something came of it: greenlight answer SIGN "what"`, open.filter((o) => o.kind !== 'asked').map(lineOf)],
    ['JOBS IN HAND', board.filter(runs).map((j) => `${j.who} at ${j.place}, ${j.stage}${standingOf(desk, j)}`)],
    ['PUT DOWN, AND TO GO ON: greenlight board JOB "at work"', board.filter((j) => j.stage === PARKED).map((j) => `${j.who} at ${j.place}: ${j.handsOver}`)],
    ['HANDED IN, AND YOU HAVE NOT REVIEWED IT: greenlight gate review JOB', unreviewed(desk)],
    ['MAKERS WANT, AND YOU HAVE NOT SIGNED', wants(page(p, p.pages.wants)).filter((w) => !w.signed && since(w.at)).map((w) => `${w.job}: ${w.words}`)],
    ['ASKED OF DEPARTMENTS, answered the same way', open.filter((o) => o.kind === 'asked').map(lineOf)],
    ['DEPARTMENTS THAT DO NOT GROW', departmentNames(p).flatMap((d) => silent(desk, d))],
    [`BEFORE ${patron}, WAITING FOR A WORD`, waiting(p).filter((s) => since(s.at)).map((s) => `${s.at}  ${s.file}`)],
    ['QUESTIONS THAT WAIT', questions(page(p, p.pages.questions)).filter((q) => !q.answer).map((q) => q.question)],
    ['PACE', standing(desk)],
    ['THE HOUR AND THE DRIVE', house(desk)],
    ...Object.entries(p.settings.also.clock).map(([title, program]): Part => [title, linesOf(desk, program)]),
  ];
}

/** The first hours of a new production. */
function beginning({ production: p }: Desk): string[] {
  const work = page(p, p.pages.work);
  const areas = areaNames(p);
  const next = (): string[] => {
    if (!areas.length) return ['Lay down the first area: greenlight new area NAME "what happens there"'];
    if (!areas.some((a) => pieces(page(p, wayOf(p, a))).length)) return [`Lay down the first piece: greenlight new piece ${areas[0]}/NAME "what happens in it"`];
    if (!begun(page(p, p.pages.begun)).length) return ['Open the first gate: greenlight gate start PIECE. Then put a job on the board: greenlight board add JOB AREA/PIECE MINUTES "what it hands over"'];
    return [];
  };
  return [...(!work || work.includes(UNFILLED) ? [`Fill in ${p.pages.work} with the person who owns the vision. Nobody can begin before.`] : []), ...next()];
}

function unreviewed(desk: Desk): string[] {
  const { production: p, now } = desk;
  const gates = page(p, p.pages.gates);
  const waits = handIns(desk).filter(({ job, at }) => {
    const review = newestGate(gates, 'review', job);
    return counts(p, at.slice(0, 16), now()) && (!review || review.at < at.slice(0, 16));
  });
  return [...new Set(waits.map((h) => `${h.job}: ${h.files.map((f) => f.path).join(', ')}`))];
}

/** A department that works and learns nothing. */
function silent(desk: Desk, department: string): string[] {
  const p = desk.production;
  if (!jobsOf(p, department)) return [];
  const owed = examOwed(desk, department);
  return [
    ...(page(p, journalOf(p, department)).includes(NOBODY) ? [`${department}: its journal is empty`] : []),
    ...(owed ? ['jobs' in owed ? `${department}: ${owed.jobs} jobs and no exam` : `${department}: no exam for ${owed.days} days`] : []),
  ];
}

function house({ production: p, now }: Desk): string[] {
  const last = when(newestGate(page(p, p.pages.gates), 'hour')?.at ?? '', now());
  const minutes = last ? minutesBetween(last, now()) : 0;
  const { bavail, bsize } = statfsSync(p.root);
  const free = bavail * bsize / 1e9;
  return [
    ...(minutes > AN_HOUR ? [`nobody has answered the hour gate for ${minutes} minutes`] : []),
    ...(free < FULL ? [`the drive has ${fixed(free, 0)} GB left: greenlight sweep`] : []),
  ];
}

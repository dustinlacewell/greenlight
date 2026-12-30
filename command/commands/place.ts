import { resolve } from 'node:path';
import { jobs, runs } from '../../core/formats/board.ts';
import { faults } from '../../core/formats/pages.ts';
import { areaOrder, pieces } from '../../core/formats/way.ts';
import { readWords } from '../../core/formats/wordlist.ts';
import { STATES } from '../../core/formats/timeline.ts';
import { areaNames, at, departmentNames, page, pageNamed, pieceNames, wayOf, type Production } from '../../core/production.ts';
import { isFile, isFolder, matching, read } from '../../core/store/files.ts';
import { flag } from '../args.ts';
import { command } from '../command.ts';
import { standing } from '../masters.ts';

const about = `    greenlight place

Names areas and pieces without a folder or without a row, and, with --heads, pages that don't say what they are.`;

export default command({
  about,
  takes: { heads: flag('also name every page with a missing or broken head') },
  run({ production: p, say, run }, { heads }) {
    say(`${p.settings.name}: ${p.root}`);
    const found = [...folders(p), ...forDepartments(p), ...order(p), ...rows(p), ...places(p), ...named(p), ...words(p), ...(heads ? unheaded(p) : [])];
    for (const program of ['ffmpeg', 'ffprobe']) {
      if (!run(program, ['-version'])) say(`note: ${program} is not installed; \`films\` and \`first-sight\` need it`);
    }
    say(found.length ? found.join('\n') : 'Everything is in its place.');
    return found.length ? 1 : 0;
  },
});

const folders = (p: Production): string[] => (['vision', 'departments'] as const)
  .filter((name) => !isFolder(at(p, p.paths[name]))).map((name) => `the folder for ${name} is missing: ${p.paths[name]}`);

function forDepartments(p: Production): string[] {
  const known = [...departmentNames(p), 'how-it-works'];
  return matching(at(p, p.pages.inThisFilm), '*.md').filter((file) => !known.includes(file.slice(0, -3)))
    .map((file) => `${p.pages.inThisFilm}/${file} speaks to a department that does not exist, so nobody is handed it`);
}

/** The order of the film names the areas that have a folder, and every one. */
function order(p: Production): string[] {
  const inOrder = areaOrder(page(p, p.pages.work)).map((a) => a.area);
  const there = areaNames(p);
  return [
    ...inOrder.filter((name) => !there.includes(name)).map((name) => `${p.pages.work} names the area \`${name}\`, and it has no folder: greenlight new area ${name} "..."`),
    ...there.filter((name) => !inOrder.includes(name)).map((name) => `the area \`${name}\` has no place in the order of the film: ${p.pages.work}, "1. ${name}: ..."`),
  ];
}

/** Each piece has its row, and each row its folder and a state that is one. */
const rows = (p: Production): string[] => areaNames(p).flatMap((area) => {
  const way = wayOf(p, area);
  const listed = pieces(page(p, way));
  const there = pieceNames(p, area);
  return [
    ...there.filter((name) => !listed.some((row) => row.piece === name)).map((name) => `the piece ${area}/${name} has no row in ${way}`),
    ...listed.flatMap(({ piece, state, written = state }) => [
      ...(!there.includes(piece) && written !== 'planned' && written !== 'dropped' ? [`${way} says ${piece} is ${written}, and it has no folder`] : []),
      ...(STATES.some((one) => one === written) ? [] : [`${way}: \`${written}\` is no state of ${piece}. There are: ${STATES.join(', ')}`]),
    ]),
  ];
});

const places = (p: Production): string[] => jobs(page(p, p.pages.board))
  .filter((job) => runs(job) && job.place !== '-' && !isFolder(at(p, p.paths.areas, job.place)))
  .map((job) => `the job ${job.who} works at ${job.place}, and there is no such place`);

/** What a master names is there. */
const named = (p: Production): string[] => standing(p).flatMap((m) => [m.program, m.picture]
  .filter((file) => file && !isFile(resolve(p.root, file)) && !isFolder(resolve(p.root, file))).map((file) => `the master ${m.name} names ${file}, and it is not there`));

/** The page of words sends to pages that are there, and to things that have a line. */
function words(p: Production): string[] {
  const { things, signs } = readWords(page(p, p.paths.words));
  const names = new Set(things.map((t) => t.name));
  return [
    ...[...things, ...signs].flatMap((line) => line.first).filter((first) => !pageNamed(p, first)).map((first) => `${p.paths.words} sends people to ${first}, and it is not there`),
    ...things.flatMap((t) => t.see.filter((other) => !names.has(other)).map((other) => `${p.paths.words}: ${t.name} points to \`${other}\`, and that has no line`)),
  ];
}

function unheaded(p: Production): string[] {
  const { vision, departments, areas, knowledge, stock, masters, verdicts } = p.paths;
  const apart = p.pages.inThisFilm.startsWith(`${vision}/`) ? [] : [p.pages.inThisFilm];
  return [vision, ...apart, departments, areas, knowledge, stock, masters, verdicts]
    .flatMap((top) => matching(at(p, top), '**/*.md').flatMap((name) => faults(read(at(p, top, name))).map((fault) => `${top}/${name} ${fault}`)));
}

import { existsSync } from 'node:fs';
import { laidText, LISTS, readLaid, type Kit, type Laid } from '../../core/formats/kits.ts';
import { faults } from '../../core/formats/pages.ts';
import { slashed } from '../../core/formats/paths.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, shown, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { copyWhole, read } from '../../core/store/files.ts';
import { held } from '../../core/store/lock.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { flag, word } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { lyingThere, openKit, PAGE, stepFor, targetOf, type Step } from '../kits.ts';

const about = `    greenlight take-in KIT --look      say what would happen, and write nothing
    greenlight take-in KIT             do it; KIT is a folder with a kit.json

Parts go into the stock, guides into the handbooks of the departments. Nothing of a kit is run, and no file of yours is written over:
what is left alone is named at the end, and the command then leaves with code 1. Call it again with a later version of the same kit:
it brings what is new, and leaves alone what you have changed since.`;

/** What a step brings, and what lies there afterwards as the kit has it. */
const COMES: readonly Step['does'][] = ['new', 'changed'];
const LIES_THERE: readonly Step['does'][] = [...COMES, 'same'];

/** `before`: what was remembered of the kit. `gone`: the places it laid then and does not name now, where the file is still here. */
interface Taking { kit: Kit; before: Laid; steps: Step[]; gone: string[] }

export default command({
  about,
  takes: { kit: word('the folder of the kit'), look: flag('only say what would happen') },
  async run(desk, args) {
    const { production: p, folder, say } = desk;
    const { kit, files } = openKit(args.kit, folder);
    if (!files.length) throw new Refused(`${PAGE} leaves nothing to take in.`);
    const list = at(p, p.paths.stock, LISTS, `${kit.name}.json`);
    lyingThere(list, at(p, p.paths.stock)); // refuses a link that leads out
    const take = () => takeIn(desk, kit, files, list, args.look);
    const taking = args.look ? take() : await held(list, take);
    const unusable = taking.steps.filter((s) => s.source.endsWith('.md') && LIES_THERE.includes(s.does))
      .flatMap((s) => faults(read(s.source)).map((fault) => `${shown(p, s.target)} ${fault}`));
    say(telling(p, taking, unusable, args.look).join('\n'));
    return unusable.length || taking.steps.some((s) => s.does === 'left') ? 1 : 0;
  },
});

function takeIn({ production: p, now }: Desk, kit: Kit, files: [string, string][], list: string, look: boolean): Taking {
  const before = remembered(list);
  const stepOf = ([place, source]: [string, string]): Step => stepFor(p, place, source, before.files[place]);
  let steps = files.map(stepOf); // all of it first: a refusal comes before the first file
  const gone = Object.keys(before.files).filter((place) => !files.some(([named]) => named === place) && existsSync(targetOf(p, place)));
  if (!look) {
    steps = files.map((file) => laidDown(stepOf(file))); // and each once more: somebody may have written meanwhile
    writeWhole(list, laidText({ name: kit.name, version: kit.version, at: clockText(now()), files: marks(steps, before.files, gone) }));
  }
  return { kit, before, steps, gone };
}

function remembered(list: string): Laid {
  const laid = readLaid(read(list));
  if (!laid) throw new Refused(`${list} cannot be read, so nobody knows which files came from this kit. Mend it, or delete it: then every file that differs is left alone.`);
  return laid;
}

function laidDown(step: Step): Step {
  if (COMES.includes(step.does)) copyWhole(step.source, step.target);
  return step;
}

/** Of a file that was left alone the old mark stays; of one that came or was there already, the mark of the kit's. */
function marks(steps: Step[], before: Record<string, string>, gone: string[]): Record<string, string> {
  return Object.fromEntries([
    ...gone.map((place) => [place, before[place]]),
    ...steps.flatMap((s) => (LIES_THERE.includes(s.does) ? [[s.place, s.mark]] : s.place in before ? [[s.place, before[s.place]]] : [])),
  ]);
}

/* --- what is said --- */

const files = (count: number): string => `${count} file${count === 1 ? '' : 's'}`;

function telling(p: Production, { kit, before, steps, gone }: Taking, unusable: string[], look: boolean): string[] {
  const came = steps.filter((s) => COMES.includes(s.does));
  const left = steps.filter((s) => s.does === 'left');
  const changed = steps.filter((s) => s.does === 'changed').length;
  const there = steps.filter((s) => s.does === 'same' || s.does === 'kept').length;
  const headline = came.length ? (look ? 'This would happen. Nothing is written yet.' : 'It is taken in.') : left.length ? 'Nothing is laid down.' : 'Everything of it is there already.';
  return [
    titled(kit, before) + (kit.what ? `: ${kit.what}` : ''),
    headline,
    ...arrived(p, came, look),
    ...(changed ? [`  ${files(changed)} of these ${look ? 'would replace' : 'replaced'} an older one of this kit that you had not changed`] : []),
    ...(there && (came.length || left.length) ? [`  ${files(there)} ${there === 1 ? 'was' : 'were'} there already`] : []),
    ...(left.length ? [`\nLEFT ALONE: ${files(left.length)}`, ...left.map((s) => `  ${shown(p, s.target)}: ${s.why}. The kit's own: ${slashed(s.source)}`)] : []),
    ...(gone.length ? [`\nNO LONGER IN THE KIT, and still here: ${files(gone.length)}. Delete what nobody needs.`, ...gone.map((place) => `  ${shown(p, targetOf(p, place))}`)] : []),
    ...(unusable.length ? ['\nPAGES THAT OTHERS CANNOT USE YET (docs/formats/page-heads.md):', ...unusable.map((fault) => `  ${fault}`)] : []),
    '',
    ...(look ? ['To do it: the same command without --look'] : whatNow(p, kit, steps)),
  ];
}

function titled({ name, version }: Kit, before: Laid): string {
  const now = `The kit ${name}${version ? `, version ${version}` : ''}`;
  return now + (before.version && before.version !== version ? ` (you had ${before.version})` : '');
}

/** One line for the stock and one for the departments, with what lies directly in them. */
function arrived(p: Production, came: Step[], look: boolean): string[] {
  return (['stock', 'departments'] as const).flatMap((kind) => {
    const inside = came.filter((s) => s.place.startsWith(`${kind}/`)).map((s) => s.place.split('/')[1]);
    if (!inside.length) return [];
    const many = kind === 'stock' ? `${files(inside.length)}:` : `${inside.length} page${inside.length === 1 ? '' : 's'} for`;
    return [`  ${p.paths[kind]}/ ${look ? 'would get' : 'got'} ${many} ${[...new Set(inside)].join(', ')}`];
  });
}

function whatNow(p: Production, kit: Kit, steps: Step[]): string[] {
  return [
    ...(steps.some((s) => s.place.startsWith('stock/')) ? [`Where a page of the kit names a file, look for it from ${p.paths.stock}/.`] : []),
    kit.next ? `Next: ${kit.next}` : 'Next: greenlight find "what you want to make"',
  ];
}

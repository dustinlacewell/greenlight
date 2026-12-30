import { readTimeline, shotsOf, TIMELINE_JSON, type RawElement, type Timeline } from '../../core/formats/timeline.ts';
import { at, page, rel } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { closest, findElements, usersOf } from '../../core/rules/elements-find.ts';
import { addElement, setElement, setUses, type Json } from '../../core/rules/elements.ts';
import { isFile } from '../../core/store/files.ts';
import { changePage } from '../../core/store/page.ts';
import { any, Misused, options } from '../args.ts';
import { command, type Desk } from '../command.ts';

const about = `    greenlight elements                                      the list
    greenlight elements WORDS                                by name, earlier name, sentence, or what it is linked to
    greenlight elements add "NAME" "ONE SENTENCE" [--where PATH ...]
    greenlight elements rename ID "NEW NAME" [ID "NEW NAME" ...]     all of them or none
    greenlight elements uses SHOT_OR_ELEMENT [ID ...]        what it is made with; without an ID: with nothing`;

export default command({
  about,
  takes: { words: any(), where: options('with add: where its work lies besides its own two folders', undefined, { shown: 'PATH' }) },
  async run(desk, { words, where }) {
    const [way, ...rest] = words;
    if (where.length && way !== 'add') throw new Misused('--where goes with add');
    if (way === 'add') return add(desk, rest, where);
    if (way === 'rename') return rename(desk, rest);
    if (way === 'uses') return link(desk, rest);
    show(desk, words);
  },
});

function listed({ production: p }: Desk): Timeline {
  if (!isFile(at(p, p.pages.timeline))) throw new Refused(`This production keeps no list of shots (${p.pages.timeline}), so it has no elements.`);
  const film = readTimeline(page(p, p.pages.timeline));
  if (film.bad.includes('timeline.json could not be read')) throw new Refused(`${p.pages.timeline} could not be read.`);
  return film;
}

/** `make` changes the list as it stands on the disk; where it says no, nothing is written. */
async function change(desk: Desk, make: (json: Json) => void): Promise<void> {
  listed(desk);
  await changePage(at(desk.production, desk.production.pages.timeline), TIMELINE_JSON, (json) => {
    const next = { ...json };
    make(next);
    return next;
  });
}

function show(desk: Desk, asked: string[]): void {
  const film = listed(desk);
  if (!film.elements.length) return desk.say('There are no elements yet: greenlight elements add "NAME" "ONE SENTENCE"');
  const found = asked.length ? findElements(film.elements, shotsOf(film), asked) : film.elements;
  if (!found.length) return desk.say(`No element is found by: ${asked.join(' ')}`);
  const made = [...shotsOf(film), ...film.elements];
  for (const e of found) desk.say(`${told(e)}\n  used by: ${usersOf(e.id, made).map((u) => u.id).join(', ') || 'nothing'}`);
}
const told = ({ id, name, was, line }: RawElement): string => `${id}: ${name}${was ? ` (was: ${was.join(', ')})` : ''}${line ? `\n  ${line}` : ''}`;

async function add(desk: Desk, rest: string[], where: string[]): Promise<void> {
  const [name, line] = rest;
  if (rest.length !== 2) throw new Misused('add takes a name and one sentence: greenlight elements add "NAME" "ONE SENTENCE"');
  if (!line.trim()) throw new Refused('Say in one sentence what it is.');
  const { production: p, folder, say } = desk;
  const places = where.map((path) => rel(p, path, folder));
  const near = closest(listed(desk).elements, name, line);
  let id = '';
  await change(desk, (json) => { id = addElement(json, name, line, p.paths, places); });
  say(`added: ${id}`);
  if (near.length) say(['closest there were already:', ...near.map(told)].join('\n'));
}

async function rename(desk: Desk, rest: string[]): Promise<void> {
  if (!rest.length || rest.length % 2) throw new Misused('rename takes an id and its new name, once or more often');
  const done: string[] = [];
  await change(desk, (json) => {
    for (let k = 0; k < rest.length; k += 2) {
      const [id, name] = [rest[k], rest[k + 1]];
      try {
        const before = setElement(json, id, { name });
        done.push(`renamed ${id}: ${before.name} -> ${name}`);
      } catch (e) {
        if (e instanceof Refused) throw new Refused(`${e.message}. Nothing was renamed.`);
        throw e;
      }
    }
  });
  desk.say(done.join('\n'));
}

async function link(desk: Desk, [target, ...ids]: string[]): Promise<void> {
  if (!target) throw new Misused('uses takes a shot or an element, and the ids of the elements it is made with');
  await change(desk, (json) => { setUses(json, target, ids); });
  desk.say(`${target} is made with ${[...new Set(ids)].join(', ') || 'nothing'}`);
}

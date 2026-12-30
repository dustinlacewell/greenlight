import { closeSync, openSync, readSync } from 'node:fs';
import { resolve } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { jsonOf, jsonText } from '../../core/formats/json.ts';
import { entryOf, pageName, talkPage, talks, type Talk } from '../../core/formats/record.ts';
import { byName } from '../../core/formats/text.ts';
import { areaNames, at, departmentNames, page, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { isFile, isFolder, namesIn } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { command } from '../command.ts';

const about = `    greenlight record

Addresses, codes and home folders are masked. A mask has holes: read a page before you publish it.`;

export default command({
  about,
  takes: {},
  run({ production: p, say }) {
    if (!p.settings.talks.length) throw new Refused('No session is named under `talks` in greenlight.json, so there is nothing to file.');
    const names = [...piecesOf(p), ...departmentNames(p)];
    const taken = new Set<string>();
    const index = talksOf(p).map((talk) => {
      const name = free(pageName(talk), taken);
      file(p, name, talkPage(talk));
      return entryOf(talk, name, names);
    });
    writeWhole(at(p, p.paths.record, 'index.json'), `${jsonText(index, { indent: 1 })}\n`);
    say(`${index.length} talks in ${p.paths.record}`);
  },
});

/** Every folder of an area, its room too. */
const piecesOf = (p: Production): string[] => areaNames(p).flatMap((area) => namesIn(at(p, p.paths.areas, area))
  .filter((name) => isFolder(at(p, p.paths.areas, area, name))).sort(byName).map((name) => `${area}/${name}`));

/** Of all sessions, in the order they began. */
const talksOf = (p: Production): Talk[] => p.settings.talks.flatMap((session) => talks(linesOf(resolve(p.root, session))))
  .sort((a, b) => a.said[0].at.getTime() - b.said[0].at.getTime());

const PART = 1 << 20;
/** What each line of a session says, one after the other: a session can be larger than one text may be. The last line may be half written. */
function* linesOf(session: string): Generator<unknown> {
  if (!isFile(session)) throw new Refused(`There is no session ${session}.`);
  const [from, part, decoder] = [openSync(session, 'r'), Buffer.alloc(PART), new StringDecoder('utf8')];
  try {
    let rest = '';
    for (let n = readSync(from, part); n > 0; n = readSync(from, part)) {
      const lines = (rest + decoder.write(part.subarray(0, n))).split('\n');
      rest = lines.pop()!;
      for (const line of lines) yield jsonOf(line);
    }
    yield jsonOf(rest + decoder.end());
  } finally { closeSync(from); }
}

/** Two jobs of one name in one minute get two pages. */
function free(name: string, taken: Set<string>): string {
  let unused = name;
  for (let n = 2; taken.has(unused); n++) unused = `${name.slice(0, -'.md'.length)}-${n}.md`;
  taken.add(unused);
  return unused;
}

/** A page that says the same already is not written again. */
function file(p: Production, name: string, text: string): void {
  const path = `${p.paths.record}/${name}`;
  if (page(p, path) !== text) writeWhole(at(p, path), text);
}

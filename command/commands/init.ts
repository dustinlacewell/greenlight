import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { FOLDERS } from '../../core/formats/folders.ts';
import { jsonText } from '../../core/formats/json.ts';
import { craftFolder, openProduction, SETTINGS } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { filesBelow, isFolder, read } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { option, word } from '../args.ts';
import { commandAnywhere } from '../command.ts';
import { area } from '../laid.ts';

const about = `    greenlight init my-film --name "My film"

Nothing that is there already is written over.`;

/** The pages a new production begins with. */
const TEMPLATE = join(import.meta.dirname, '../../src/greenlight/template');
/** A file with a dot is easily lost when the package is built. */
const RENAMED: Record<string, string> = { gitignore: '.gitignore' };
const FIRST_AREA = { name: 'opening', sentence: 'The first minute: what does somebody see before they know anything?' };

export default commandAnywhere({
  about,
  takes: { folder: word(), name: option('the name of the film') },
  async run({ folder, env, say }, args) {
    const top = emptyOfProduction(resolve(folder, args.folder));
    layTemplate(top);
    mkdirSync(join(top, FOLDERS.output), { recursive: true });
    const name = nameFilm(top, args.name || basename(top));
    if (!existsSync(join(top, FOLDERS.areas))) await area(openProduction(top, { craft: craftFolder(env) }), FIRST_AREA.name, FIRST_AREA.sentence);
    say([
      `"${name}" lies in ${top}\n`,
      'Now, in this order:',
      '1. Put the lines of director-agent.md into the instructions of the agent that directs (CLAUDE.md, AGENTS.md).',
      '2. Fill in studio/vision/the-work.md together with the person who owns the vision.',
      '3. greenlight clock   says what is missing next.',
    ].join('\n'));
  },
});

/** The folder, made where it was not, as this system writes its path. */
function emptyOfProduction(asked: string): string {
  if (existsSync(join(asked, SETTINGS))) throw new Refused(`There is a production in ${realpathSync.native(asked)} already.`);
  if (existsSync(asked) && !isFolder(asked)) throw new Refused(`${asked} is a file, not a folder.`);
  mkdirSync(asked, { recursive: true });
  return realpathSync.native(asked);
}

function layTemplate(top: string): void {
  for (const source of filesBelow(TEMPLATE).filter((file) => !/\.pyc?$/.test(file))) {
    const target = join(top, dirname(source), RENAMED[basename(source)] ?? basename(source));
    if (!existsSync(target)) writeWhole(target, read(join(TEMPLATE, source)));
  }
}

function nameFilm(top: string, name: string): string {
  const file = join(top, SETTINGS);
  writeWhole(file, `${jsonText({ ...JSON.parse(read(file)) as object, name }, { indent: 2 })}\n`);
  return name;
}

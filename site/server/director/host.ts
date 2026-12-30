/** The director's own program: `node server/director/host.ts VERSION`, started by the site when it is needed (start.ts). */
import { join } from 'node:path';
import { DIR } from '../../shared/folders.ts';
import { keepThePlans } from '../planned/keep.ts';
import { frames } from '../media/frame.ts';
import { sounds } from '../media/sound.ts';
import { openProduction } from '../production.ts';
import { clockText } from '../write/notes.ts';
import { writeWhole } from '../write/atomic.ts';
import { crewOf } from '../news/crew.ts';
import { newsDisk } from '../news/disk.ts';
import { claude } from './claude.ts';
import { director } from './director.ts';
import { keepTheFive } from './five.ts';
import { house } from './house.ts';
import { keepHearing } from './hears.ts';
import { keepTheHour } from './hour.ts';
import { hostFile, keptIn, talkFile, talkIn, type Host } from './keep.ts';
import { lineOfProduction } from './link.ts';
import { momentOf } from './moment.ts';
import { settingsOf } from './settings.ts';
import { versionOf } from './start.ts';
import { tidySteps } from './steps-file.ts';
import { instructions } from './who.ts';

const { root, patron, model, asks, reads, readonly } = openProduction();
const say = (words: string) => console.log(`${clockText(new Date())} ${process.pid} ${words}`);
if (readonly) throw new Error('nothing may be written into this production: the director is not here');

const one = director({
  root, runner: claude, talk: talkIn(root), kept: keptIn(root), model, neverAsks: !asks, file: talkFile(),
  moment: momentOf(root, frames(root), sounds()),
  crew: (on) => crewOf({ disk: newsDisk(root), ...on }),
  instructions: () => instructions(root, { patron, talk: talkFile(), vision: DIR.vision, reads, asks }),
});
let stopHearing = () => {};
try {
  const here = await house(one, { line: lineOfProduction(root), version: process.argv[2] ?? versionOf(settingsOf(root)), ended: () => { stopHearing(); say('ends: nothing was in hand'); process.exit(0); } });
  for (const end of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(end, () => here.end());
  tidySteps(root);
  writeWhole(hostFile(root), `${JSON.stringify({ pid: process.pid, folder: join(import.meta.dirname, '..', '..', '..'), since: clockText(new Date()), plans: true } satisfies Host)}\n`);
  say('begins');
  one.wake();
  keepTheHour({ root, tell: one.wakeWith });
  keepTheFive({ root, tell: one.wakeWith });
  keepThePlans({ root, tell: one.wakeWith, listen: one.listen });
  stopHearing = keepHearing({ root, tell: one.wakeWith });
} catch (e) {
  // Two sites asked for it at the same moment: the other one is enough.
  if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e;
  process.exit(0);
}

/**
 * The program of the rooms: `node server/deliver/host.ts VERSION`, started by the site while a crew is called together
 * somewhere (start.ts). The agents run here and not in the director's talk: he hears only what is said to him.
 */
import { openProduction as openCore } from '../../../core/production.ts';
import { clockText } from '../../../core/formats/times.ts';
import { readInUse } from '../accounts/file.ts';
import { keptAllowance } from '../allowance/file.ts';
import { askedOnce, inRoom } from '../director/claude.ts';
import { pairFile } from '../director/pair.ts';
import { settingsOf } from '../director/settings.ts';
import { isHot, paceState, weekOf } from '../news/pace.ts';
import { openProduction } from '../production.ts';
import { roomsDisk } from './disk.ts';
import { greenlightIn, preparer } from './prepare.ts';
import { rooms } from './rooms.ts';
import { alone, wantedVersion, versionOfRooms } from './start.ts';
import { RULES, slower } from './wake.ts';

const LOOK = 2000;
/** So long nothing was in hand before it leaves. */
const CALM = 60_000;

const { root, model, asks, readonly } = openProduction();
const say = (words: string) => console.log(`${clockText(new Date())} ${process.pid} ${words}`);
if (readonly) throw new Error('nothing may be written into this production: no crew is called');
const version = process.argv[2] ?? versionOfRooms(root);
const { paths, pages } = openCore(root, { config: process.env['GREENLIGHT_CONFIG'] });

/** One look at the plan is enough for a while. */
let pace = { at: -Infinity, hot: false };
function hot(): boolean {
  const now = Date.now();
  if (now - pace.at < 60_000) return pace.hot;
  const plan = keptAllowance(root, now);
  pace = { at: now, hot: !!plan && isHot(paceState(plan, weekOf(settingsOf(root), new Date(now)))) };
  return pace.hot;
}
const small = ({ system, words, cwd }: { system: string; words: string; cwd: string }) => askedOnce({ system, words, cwd, model: 'haiku', account: readInUse(root).folder });

if (await alone(root)) {
  const all = rooms({
    disk: roomsDisk({ root, paths }), folder: root,
    // The one the director runs on now, as with every maker of his.
    run: (order, hear) => { const { ran, chosen } = pairFile(root).read(); return inRoom({ ...order, ...(ran ?? chosen ?? { model }), neverAsks: !asks, account: readInUse(root).folder }, hear); },
    prepare: preparer({ root, pages, greenlight: greenlightIn(root), small }),
    rules: () => (hot() ? slower(RULES) : RULES),
  });
  say('begins');
  let busy = Date.now();
  const leave = (why: string) => { say(`ends: ${why}`); all.end(); process.exit(0); };
  for (const end of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(end, () => leave(end));
  setInterval(() => {
    const newer = (wantedVersion(root) ?? version) !== version;
    if (newer && all.idle()) return leave('a newer one takes its place');
    // Whoever works comes to an end; nobody new is begun by yesterday's code.
    if (!newer) all.look();
    if (!all.idle() || all.open()) busy = Date.now();
    else if (Date.now() - busy > CALM) leave('nobody is called together');
  }, LOOK);
}

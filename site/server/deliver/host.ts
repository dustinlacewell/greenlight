/**
 * The program of the rooms: `node server/deliver/host.ts VERSION`, started by the site while a crew is called together
 * somewhere (start.ts). The agents run here and not in the director's talk: he hears only what is said to him.
 */
import { join } from 'node:path';
import { writeWhole } from '../../../core/store/whole.ts';
import { openProduction as openCore } from '../../../core/production.ts';
import { clockText } from '../../../core/formats/times.ts';
import { readInUse } from '../accounts/file.ts';
import { keptAllowance } from '../allowance/file.ts';
import { askedOnce, inRoom } from '../director/claude.ts';
import { pairFile } from '../director/pair.ts';
import { settingsOf } from '../director/settings.ts';
import { chosenIn } from '../director/size.ts';
import { isHot, paceState, paceWords, weekOf } from '../news/pace.ts';
import { openProduction } from '../production.ts';
import { roomsDisk } from './disk.ts';
import { greenlightIn, preparer } from './prepare.ts';
import { rooms } from './rooms.ts';
import { alone, roomsFile, wantedVersion, versionOfRooms } from './start.ts';
import { RULES, slower } from './wake.ts';

const LOOK = 2000;
/** So long nothing was in hand before it leaves. */
const CALM = 60_000;
/** So long those at work have to come to an end by themselves when a newer version waits; then it takes them over in the middle. */
const HAND_OVER = 20 * 60_000;

const { root, model, asks, readonly } = openProduction();
const say = (words: string) => console.log(`${clockText(new Date())} ${process.pid} ${words}`);
if (readonly) throw new Error('nothing may be written into this production: no crew is called');
const version = process.argv[2] ?? versionOfRooms(root);
const production = openCore(root, { config: process.env['GREENLIGHT_CONFIG'] });

/** One look at the plan is enough for a while. */
let pace: { at: number; words?: string } = { at: -Infinity };
/** What is said of the plan while too much of it is used. */
function tooFast(): string | undefined {
  const now = Date.now();
  if (now - pace.at < 60_000) return pace.words;
  const plan = keptAllowance(root, now);
  const state = plan && paceState(plan, weekOf(settingsOf(root), new Date(now)));
  pace = { at: now, ...(state && isHot(state) ? { words: paceWords(state, plan) } : {}) };
  return pace.words;
}
const small = ({ system, words, cwd }: { system: string; words: string; cwd: string }) => askedOnce({ system, words, cwd, model: 'haiku', account: readInUse(root).folder });

if (await alone(root)) {
  const all = rooms({
    disk: roomsDisk(production), folder: root,
    // The one the director runs on now, as with every maker of his.
    run: (order, hear) => { const { ran, chosen } = pairFile(root).read(); return inRoom({ ...order, ...(ran ?? chosen ?? { model }), neverAsks: !asks, compactAt: chosenIn(root).read(), account: readInUse(root).folder }, hear); },
    prepare: preparer({ root, pages: production.pages, greenlight: greenlightIn(root), small }),
    pace: tooFast,
    rules: () => (tooFast() ? slower(RULES) : RULES),
  });
  writeWhole(roomsFile(root), `${JSON.stringify({ pid: process.pid, folder: join(import.meta.dirname, '..', '..', '..') })}\n`);
  say('begins');
  let busy = Date.now();
  let since: number | undefined;
  const leave = (why: string) => { say(`ends: ${why}`); all.leave(); process.exit(0); };
  for (const end of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(end, () => leave(end));
  setInterval(() => {
    const newer = (wantedVersion(root) ?? version) !== version;
    since = newer ? since ?? Date.now() : undefined;
    if (since && (all.idle() || Date.now() - since > HAND_OVER)) return leave('a newer one takes its place');
    // Whoever works is looked after until then; nobody new is begun by yesterday's code.
    all.look(!newer);
    if (!all.idle() || all.open()) busy = Date.now();
    else if (Date.now() - busy > CALM) leave('nobody is called together');
  }, LOOK);
}

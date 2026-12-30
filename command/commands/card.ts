import { type Edge, run, THIS_PROGRAM } from '../../card/command.ts';
import { flag, any, inWays, option, word, type Takes } from '../args.ts';
import { command, type Desk } from '../command.ts';

const about = `    greenlight card run WHO "what" -- python render.py ...      waits for its turn, runs, leaves
    greenlight card send WHO "what" render.py [FOLDER ...] -- ...    freezes the program first, so that everybody may go on editing
    greenlight card status                                      who works, who waits, how much of the last hour was used
    greenlight card log                                         the last thirty turns
    greenlight card watch                                       ends with a sentence when the card is gone or too hot (nvidia-smi)

Who came first goes first. Three words change that:
    --quick 5        your word that this turn takes about 5 seconds. Turns of 30 seconds at most go before the others, and a
                     program that takes its own turns lets them in at its next pause
    --behind         gives way to everybody else
    --own-turns      the program starts at once, loads and compiles beside the others, takes the card itself at its first launch
                     and is off it two seconds after its last one. For programs that draw through card/client/greenlight_card.py

\`send\` copies the folder of the program, and the folders you name, three deep, and starts the program from the copy at the top
of the production. Full paths to living code are led into the copy, and the folders they need come along. What still leads back
to living code is refused. Results and caches may be named in full. After the turn it says which living files were read all the same.
    --only-look            freezes and looks, does not go into the line
    --living-ok "why"      goes although the program names living code
    --through "COMMAND"    what starts the program, instead of \`python\`

This command only reads along: who stops it stops nothing. The job goes on, also one that still waits for its turn, and the line
stays shut until it has ended by itself. Only Ctrl-C while it waits takes it out of the line. So a \`timeout\` round it ends
nothing either. If a job leaves programs running, the line stays shut until they have ended too.
Don't kill a job that draws: that can take the driver with it.

--line NAME keeps another line, for anything else there is only one of: an editor, a build.`;

const LINE = { line: option('another line than that of the card', undefined, { shown: 'NAME' }) } satisfies Takes;
const TURN = {
  ...LINE,
  quick: option('about so long this turn holds the card; 30 at most go before the others', undefined, { shown: 'SECONDS' }),
  behind: flag('gives way to everybody else'),
  ownTurns: flag('the program takes its turns itself'),
} satisfies Takes;
const WHO = { who: word(), what: word('what the turn is for, in a few words') } satisfies Takes;

export default command({
  about,
  takesACommand: true,
  takes: inWays({
    run: { ...WHO, ...TURN },
    send: {
      ...WHO, program: word('the program, from the top of the production'), folders: any('folders it reads code from', undefined, { shown: 'FOLDER' }), ...TURN,
      onlyLook: flag('does not go into the line'), livingOk: option('goes although it names living code', undefined, { shown: 'WHY' }), through: option('what starts the program', undefined, { shown: 'COMMAND' }),
    },
    status: LINE,
    log: LINE,
    watch: { once: flag('looks once') },
  }),
  run: (desk, { way, ...args }, behind) => run(desk.production, { does: way, ...args, command: behind }, edgeOf(desk)),
});

/** Our sentences go where those of every command go. What the job writes goes on byte by byte, as it comes. */
function edgeOf({ env, folder, say, warn }: Desk): Edge {
  const to = (tell: (words: string) => void, pass: Edge['out']): Edge['out'] => async (part) => (typeof part === 'string' ? tell(part.replace(/\n$/, '')) : pass(part));
  return { env, folder, out: to(say, THIS_PROGRAM.out), err: to(warn, THIS_PROGRAM.err) };
}

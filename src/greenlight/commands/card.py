"""One job at a time on the graphics card, in a fair order: short ones first, but nobody waits forever.

    greenlight card run WHO "what" -- python render.py ...      waits for its turn, runs, leaves
    greenlight card send WHO "what" render.py [FOLDER ...] -- ...    freezes the program first, so that everybody may go on editing
    greenlight card status                                      who works, who waits, how much of the last hour was used
    greenlight card log                                         the last thirty turns
    greenlight card watch                                       ends with a sentence when the card is gone or too hot (nvidia-smi)

How long a turn will take is learned from the last ones like it. Three words change the order:
    --quick 5        your word that this turn takes about 5 seconds, so it goes before long ones. Whoever holds the card
                     three times as long isn't believed for the next seven turns
    --behind         gives way to everybody else
    --own-turns      the program starts at once, loads and compiles beside the others, takes the card itself at its first launch
                     and is off it two seconds after its last one. For programs that draw through greenlight.queue.hand

`send` copies the folder of the program, and the folders you name, three deep, and starts the program from the copy at the top
of the production. Full paths to living code are led into the copy, and the folders they need come along. What still leads back
to living code is refused. Results and caches may be named in full. After the turn it says which living files were read all the same.
    --only-look            freezes and looks, does not go into the line
    --living-ok "why"      goes although the program names living code
    --through "COMMAND"    what starts the program, instead of `python`

If this command is stopped while the job runs, the job goes on, and the line stays shut until it has ended by itself. One that
draws through greenlight.queue.hand ends before its next launch.
Don't put a `timeout` round it, and don't kill a job that draws: that can take the driver with it.

--line NAME keeps another line, for anything else there is only one of: an editor, a build."""
import os
import shlex
import shutil
import sys
import time

from greenlight.commands._card_health import watch
from greenlight.disk import Refusal
from greenlight.queue import frozen, hand, job, sender, time_limit, warm
from greenlight.queue.line import line, to_stderr
from greenlight.queue.seats import Seats

TAKES_A_COMMAND = True      # everything after --
TURNS_SHOWN = 30
LINES_SHOWN = 20


def arguments(parser):
    parser.add_argument('does', choices=('run', 'send', 'status', 'log', 'watch'))
    parser.add_argument('who', nargs='?')
    parser.add_argument('what', nargs='?', default='')
    parser.add_argument('program', nargs='?', help='send: the program, from the top of the production')
    parser.add_argument('folders', nargs='*', help='send: folders it reads code from')
    parser.add_argument('--line', default='card')
    parser.add_argument('--quick', metavar='SECONDS', default=os.environ.get(hand.SAID), help='about so long this turn holds the card')
    parser.add_argument('--behind', action='store_true', help='gives way to everybody else')
    parser.add_argument('--own-turns', action='store_true', help='the program takes its turns itself')
    parser.add_argument('--only-look', action='store_true', help='send: does not go into the line')
    parser.add_argument('--living-ok', metavar='WHY', help='send: goes although it names living code')
    parser.add_argument('--through', metavar='COMMAND', help='send: what starts the program')
    parser.add_argument('--once', action='store_true', help='watch: look once')


def run(production, args):
    if args.does == 'watch':
        return watch(args.once)
    its_line = line(args.line, production)
    if args.does == 'status':
        return status(its_line)
    if args.does == 'log':
        return log(its_line)
    if args.does == 'send':
        return send(production, its_line, args)
    if not (args.who and args.what and args.command) or args.program:
        raise Refusal('greenlight card run WHO "what" -- COMMAND')
    return start(production, its_line, args, args.command)


def send(production, its_line, args):
    if not (args.who and args.what and args.program):
        raise Refusal('greenlight card send WHO "what" PROGRAM [FOLDER ...] -- [arguments of the program]')
    copy = frozen.make(production, args.who, args.program, args.folders)
    for words in copy.told:
        to_stderr(words)
    if copy.refused:
        to_stderr('These lines lead back to living code:')
        for page, line_, words, why in copy.refused[:LINES_SHOWN]:
            to_stderr(f'  {page}:{line_}: {words}   ({why})')
        if not args.living_ok:
            raise Refusal('Not sent. Take such paths from os.path.dirname(__file__), or say why it is safe: --living-ok "why"')
    print(f'copy: {copy.folder.relative_to(production.top).as_posix()}', flush=True)
    if args.only_look:
        return 0
    through = shlex.split(args.through) if args.through else [shutil.which('python') or sys.executable]
    code = start(production, its_line, args, [*through, str(copy.program), *args.command], production.top, frozen.watch(production, copy))
    for way in frozen.read_all_the_same(copy):
        to_stderr(f'It read a living file while it ran: {way}')
    return code


def start(production, its_line, args, command, folder=None, more=None):
    """Its exit code, when it has had its turn"""
    if time_limit.stands_round_us():
        raise Refusal('Not started: a `timeout` stands round this command, and would cut the job off on the card. Take it away; start the command in the background and wait for its end.')
    with sender.at_home(its_line.folder, dict(who=args.who, what=args.what)) as environment:
        return start_in_turn(production, its_line, args, command, {**environment, **(more or {}), 'GREENLIGHT_PRODUCTION': str(production.top)}, folder)


def start_in_turn(production, its_line, args, command, environment, folder):
    if args.own_turns:
        why_not = warm.why_not(its_line.folder, args.who, production.settings['queue']['ordinary'])
        if not why_not:
            return start_warm(production, its_line, args, command, environment, folder)
        to_stderr(f'An ordinary turn: {why_not}.')
    with its_line.turn(args.who, args.what, args.behind, to_stderr, args.quick) as turn:
        code = turn.run(command, environment, folder)
        turn.end = 'failed' if code else 'done'
        return code


def start_warm(production, its_line, args, command, environment, folder):
    environment |= {hand.WHO: args.who, hand.WHAT: args.what, hand.CAME: str(time.time()), hand.SAID: str(args.quick or ''), hand.BEHIND: '1' if args.behind else ''}
    with Seats(its_line.folder / 'seats', production.settings['queue']['seats']).sit(to_stderr, args.quick) as seat:
        return job.run(command, {**os.environ, **environment}, [seat], folder, to_stderr)


def status(its_line):
    its_line.tidy()
    now, at_work, old = its_line.clock(), its_line.holding(), its_line.old_lock
    if at_work:
        print(f'at work: {at_work["who"]}, {at_work["what"]}, for {now - at_work["since"]:.0f} s')
    elif old.number():
        print(f'at work: a program outside this line, which has made {old.path}. We never take that away.')
        if old.is_from_before_the_start():
            print('It is older than the last start of this computer, so its program is gone. If you are sure of that, delete it.')
    else:
        print('at work: nobody')
    for h in its_line.helpers():
        print(f'inside a turn: {h["who"]}, {h["what"]}')
    for t in its_line.waiting():
        print(f'waits: {t["who"]}, {t["what"]}, for {now - t["came"]:.0f} s; its turn takes about {t["guess"]:.0f} s{"; gives way to all" if t["behind"] else ""}')
    used = sum(max(0, min(now, t['began'] + t['held']) - max(now - 3600, t['began'])) for t in its_line.logged())
    used += min(3600, now - at_work['since']) if at_work else 0
    print(f'the last hour: {min(100, used / 36):.0f} per cent of it somebody held the line')
    if stopped := warm.why_not(its_line.folder, '', ()):
        print(stopped)


def log(its_line):
    for t in its_line.logged()[-TURNS_SHOWN:]:
        word = f'; said {t["said"]:g} s and held far longer' if t.get('broken') else ''
        print(f'{time.strftime("%d %b %H:%M", time.localtime(t["began"]))}  {t["who"]}, {t["what"]}: waited {t["waited"]:.0f} s, held {t["held"]:.0f} s, {t.get("end", "done")}{word}')

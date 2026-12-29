"""One job at a time on the graphics card, in a fair order: short ones first, but nobody waits forever.

    greenlight card run WHO "what" -- python render.py ...      waits for its turn, runs, leaves
    greenlight card status                                      who works, who waits, how much of the last hour was used
    greenlight card log                                         the last thirty turns
    greenlight card watch                                       ends with a sentence when the card is gone or too hot (nvidia-smi)

How long a turn will take is learned from the last ones like it. Three words change the order:
    --quick 5        your word that this turn takes about 5 seconds, so it goes before long ones. Whoever holds the card
                     three times as long isn't believed for the next seven turns
    --behind         gives way to everybody else
    --own-turns      the program starts at once, loads and compiles beside the others, takes the card itself at its first launch
                     and is off it two seconds after its last one. For programs that draw through greenlight.queue.hand

If this command is stopped while the job runs, the job goes on, and the line stays shut until it has ended by itself. One that
draws through greenlight.queue.hand ends before its next launch.
Don't put a `timeout` round it, and don't kill a job that draws: that can take the driver with it.

--line NAME keeps another line, for anything else there is only one of: an editor, a build."""
import os
import time

from greenlight.commands._card_health import watch
from greenlight.disk import Refusal
from greenlight.queue import hand, job, sender, time_limit, warm
from greenlight.queue.line import line, to_stderr
from greenlight.queue.seats import Seats

TAKES_A_COMMAND = True      # everything after --
TURNS_SHOWN = 30


def arguments(parser):
    parser.add_argument('does', choices=('run', 'status', 'log', 'watch'))
    parser.add_argument('who', nargs='?')
    parser.add_argument('what', nargs='?', default='')
    parser.add_argument('--line', default='card')
    parser.add_argument('--quick', metavar='SECONDS', default=os.environ.get(hand.SAID), help='about so long this turn holds the card')
    parser.add_argument('--behind', action='store_true', help='gives way to everybody else')
    parser.add_argument('--own-turns', action='store_true', help='the program takes its turns itself')
    parser.add_argument('--once', action='store_true', help='watch: look once')


def run(production, args):
    if args.does == 'watch':
        return watch(args.once)
    its_line = line(args.line, production)
    if args.does == 'status':
        return status(its_line)
    if args.does == 'log':
        return log(its_line)
    if not (args.who and args.what and args.command):
        raise Refusal('greenlight card run WHO "what" -- COMMAND')
    return start(production, its_line, args, args.command)


def start(production, its_line, args, command, folder=None):
    """Its exit code, when it has had its turn"""
    if time_limit.stands_round_us():
        raise Refusal('Not started: a `timeout` stands round this command, and would cut the job off on the card. Take it away; start the command in the background and wait for its end.')
    with sender.at_home(its_line.folder, dict(who=args.who, what=args.what)) as environment:
        return start_in_turn(production, its_line, args, command, {**environment, 'GREENLIGHT_PRODUCTION': str(production.top)}, folder)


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

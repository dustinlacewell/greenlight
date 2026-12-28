"""One job at a time on the graphics card, in a fair order: short ones first, but nobody waits forever.

    greenlight card run WHO "what" -- python render.py ...      waits for its turn, runs, leaves
    greenlight card run WHO "what" --behind -- ...              gives way to everybody else
    greenlight card run WHO "what" --own-turns -- ...           the program takes its turns itself (greenlight.queue.line)
    greenlight card status                                      who works, who waits, how much of the last hour was used
    greenlight card watch                                       ends with a sentence when the card is gone or too hot (nvidia-smi)

--line NAME keeps another line, for anything else there is only one of: an editor, a build."""
import os
import subprocess
import sys

from greenlight.commands._card_health import watch
from greenlight.disk import Refusal
from greenlight.queue.line import Line, Seats

TAKES_A_COMMAND = True      # everything after --


def arguments(parser):
    parser.add_argument('does', choices=('run', 'status', 'watch'))
    parser.add_argument('who', nargs='?')
    parser.add_argument('what', nargs='?', default='')
    parser.add_argument('--line', default='card')
    parser.add_argument('--behind', action='store_true')
    parser.add_argument('--own-turns', action='store_true')
    parser.add_argument('--once', action='store_true', help='watch: look once')


def run(production, args):
    folder = production.own_cache / 'queue' / args.line
    if args.does == 'watch':
        return watch(args.once)
    if args.does == 'status':
        return status(Line(folder))
    if not (args.who and args.what and args.command):
        raise Refusal('greenlight card run WHO "what" -- COMMAND')
    environment = {**os.environ, 'GREENLIGHT_PRODUCTION': str(production.top), 'GREENLIGHT_SHARE': str(production.settings['queue']['share'])}
    say = lambda words: print(words, file=sys.stderr, flush=True)
    with Seats(folder, production.settings['queue']['seats']).sit(say) if args.own_turns else Line(folder).turn(args.who, args.what, args.behind, say):
        if not args.own_turns:
            environment['GREENLIGHT_HOLDS'] = str(folder)
        try:
            return subprocess.run(args.command, env=environment).returncode
        except FileNotFoundError:
            raise Refusal(f'There is no program {args.command[0]}.') from None


def status(line):
    now, at_work = line.clock(), line.holding()
    print(f'at work: {at_work["who"]}, {at_work["what"]}, for {now - at_work["since"]:.0f} s' if at_work else 'at work: nobody')
    for t in line.waiting():
        print(f'waits: {t["who"]}, {t["what"]}, for {now - t["came"]:.0f} s; its turn takes about {t["guess"]:.0f} s')
    used = sum(max(0, min(now, t['began'] + t['held']) - max(now - 3600, t['began'])) for t in line.logged())
    used += min(3600, now - at_work['since']) if at_work else 0
    print(f'the last hour: {min(100, used / 36):.0f} per cent of it somebody held the line')

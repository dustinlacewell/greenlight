"""The command `greenlight`: finds the production, hands it to one file of commands/, prints what went wrong."""
import argparse
import importlib
import sys

from greenlight import __version__
from greenlight.commands import _feed, _moved
from greenlight.disk import Refusal, speak_utf8
from greenlight.production import find

MOMENTS = {
    'start a production': ['init', 'new', 'take-in', 'place'],
    'start a job': ['gate', 'board', 'begin', 'heard', 'want', 'find'],
    'during a job': ['deliver', 'room', 'feed', 'watch', 'masters'],
    'end a job': ['look-back', 'hand-in'],
    'show a thing': ['films', 'first-sight', 'sent', 'verdict', 'ask'],
    'the hour': ['clock', 'plan', 'answer', 'pace', 'record', 'sweep', 'offer'],
    'the graphics card': ['card'],
}
NAMES = [name for names in MOMENTS.values() for name in names]


def load(name):
    """A command is a module with a docstring, arguments(parser) and run(production, args) -> exit code or None"""
    return importlib.import_module('greenlight.commands.' + name.replace('-', '_'))


def summary(name):
    return _moved.SUMMARIES.get(name) or load(name).__doc__.strip().split('\n', 1)[0]


def overview():
    lines = ['greenlight runs a video production made by a team of AI agents, with one person who owns the vision.', '']
    for moment, names in MOMENTS.items():
        lines += [moment.upper(), *(f'  {name:<12} {summary(name)}' for name in names), '']
    return '\n'.join(lines + ['greenlight help COMMAND says how to call one.'])


def parser_of(name):
    module = load(name)
    parser = argparse.ArgumentParser(prog=f'greenlight {name}', description=module.__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    module.arguments(parser)
    return parser


def main(argv=None):
    speak_utf8()
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in ('help', '-h', '--help'):
        if len(argv) > 1 and argv[1] in (*_moved.SUMMARIES, *_moved.NEW):
            return handed_over(['help', argv[1]])
        if len(argv) > 1 and argv[1] in NAMES:
            parser_of(argv[1]).print_help()
        else:
            print(overview())
        return 0
    if argv[0] in ('--version', 'version'):
        print(__version__)
        return 0
    if argv[0] in _moved.NEW:
        return handed_over(argv)
    if argv[0] not in NAMES:
        print(f'There is no command `{argv[0]}`.\n\n{overview()}', file=sys.stderr)
        return 2
    return handed_over(argv) if argv[0] in _moved.SUMMARIES else run(argv[0], argv[1:])


def handed_over(argv):
    try:
        return _moved.hand_over(argv)
    except Refusal as no:
        print(no, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


def run(name, argv):
    module = load(name)
    command = []
    if '--' in argv and getattr(module, 'TAKES_A_COMMAND', False):
        at = argv.index('--')
        argv, command = argv[:at], argv[at + 1:]
    args = parser_of(name).parse_args(argv)
    args.command = command
    try:
        production = None if getattr(module, 'WITHOUT_PRODUCTION', False) else find()
        code = module.run(production, args) or 0
        _feed.beneath(production)
        return code
    except Refusal as no:
        print(no, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130

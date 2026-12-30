"""Lay a finished thing before the patron, once every check has let it through.

    greenlight sent FILE "what it is, where it stands in the film, what is still rough"
    greenlight sent                       what waits for the patron's word

A choice between two or three: send them one after the other with notes that begin with `Option 1: Name.`, `Option 2: Name.`"""
from greenlight.commands import _hand_ins, _masters, _sight
from greenlight.commands._waiting import waiting
from greenlight.core import gates, verdicts
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Refusal, change_page, mark, read

TITLE = top('what was shown to the patron, newest first', 'argued', 'checked', 'written by greenlight as it happened', 'Shown to the patron')


def arguments(parser):
    parser.add_argument('file', nargs='?')
    parser.add_argument('note', nargs='?')


def run(production, args):
    if not args.file:
        for s in waiting(production):
            print(f'{s.at}  {s.file}  {s.note}')
        return 0
    path, name = production.file(args.file)
    note = one_line(args.note or '')
    refuse(production, path, name, note)
    line = verdicts.sent_line(production.now(), name, mark(path), note)
    change_page(production.sent, TEXT, lambda text: on_top(text or TITLE, line))
    for words in _masters.say_it_too(production, path):
        print('Say this too:', words)
    print(f'{name} lies before {production.patron}. Say so in one short message: what it is, and what is still rough.')


def refuse(production, path, name, note):
    if len(note.split()) < 5:
        raise Refusal('Say in plain words what it is, where it stands in the film, and what is still rough.')
    before = [s for s in verdicts.sent(read(production.sent)) if s.file == name]
    if before and before[0].mark != mark(path):
        raise Refusal(f'{name} was shown on {before[0].at} and is another file now. What was shown is never written over: give the new one a new name.')
    if before:
        raise Refusal(f'{name} was shown already, on {before[0].at}.')
    if not _hand_ins.stands(production, path):
        raise Refusal(f'It was not handed in. Its maker looks back first: greenlight hand-in JOB {name}')
    if lost := _masters.shut(production, path, name):
        raise Refusal('\n- '.join(['Not everything that was won is still there:', *lost]))
    if not gates.is_open(read(production.gates), 'show', name):
        raise Refusal(f'The gate is not open. First: greenlight gate show {name}')
    if no := _sight.shut(production, path, name):
        raise Refusal(no)


def on_top(text, line):
    head, _, rest = text.partition('\n- ')
    return head.rstrip('\n') + '\n\n' + line + ('- ' + rest if rest else '')

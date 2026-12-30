"""The director's checklists, asked and answered in writing. A gate can say no.

    greenlight gate                            the gates there are
    greenlight gate review                     its questions
    greenlight gate review JOB "..." "..."     the answers, one for each question; one that begins with NO: shuts the gate

`review` also looks whether the maker began, wanted something, looked back, and truly changed a page or a tool.
`greenlight gate show FILM` also says what machines see in the film, before you answer.
The name for `show` is the path of the file: nothing is sent to the patron without that gate."""
from greenlight.commands import _also
from greenlight.commands._unready import unready
from greenlight.core import gates
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Refusal, change_page, read
from greenlight.production import FILMS
from greenlight.video.look_over import look_over

TITLE = top("the director's answers at each gate, newest first", 'raw', 'checked', 'written by greenlight gate', 'Gates')


def arguments(parser):
    parser.add_argument('gate', nargs='?')
    parser.add_argument('name', nargs='?', help='a job, a file, or an hour')
    parser.add_argument('answers', nargs='*')


def run(production, args):
    lists = gates.questions(read(production.checklists()))
    if args.gate not in lists:
        print('gates: ' + ', '.join(lists) + '\ngreenlight gate GATE asks')
        return 0 if not args.gate else 1
    if not args.answers:
        print(*(f'{k}. {q}' for k, q in enumerate(lists[args.gate], 1)), sep='\n')
        if args.gate == 'show' and args.name:
            print('\nWhat the machines see in it:', *machines(production, args.name), sep='\n')
        return 0
    name = production.file(args.name)[1] if args.gate == 'show' else args.name
    answers = [one_line(a) for a in args.answers]
    faults = list(gates.faults(lists[args.gate], answers)) + (unready(production, name) if args.gate == 'review' else [])
    if faults:
        raise Refusal('\n'.join(faults))
    return answer(production, args.gate, name, answers)


def machines(production, name):
    """The production's own programs (`also.show`), else the one that every film can be asked by."""
    path, name = production.file(name)
    if path.suffix.lower() not in FILMS:
        return ['It is no film: look at it at its full size.']
    if own := production.settings['also']['show']:
        return [line for command in own for line in _also.lines(production, command, file=name)]
    return [f'{"well" if good else "LOOK"}  {said}' for good, said in look_over(path)]


def answer(production, gate, name, answers):
    entry = gates.entry(production.now(), gate, name, answers)

    def on_top(text):
        head, _, rest = (text or TITLE).partition('# Gates\n')
        return f'{head}# Gates\n\n{entry}\n{rest.lstrip()}'
    change_page(production.gates, TEXT, on_top)
    shut = gates.shut_at(answers)
    if shut:
        print(f'{gate} {name}: SHUT at {", ".join(map(str, shut))}. Mend it, then answer again.')
        return 1
    print(f'{gate} {name}: open')

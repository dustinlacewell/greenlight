"""What needs the director now: words of the patron, late jobs, open requests, silent departments. Run it once an hour.

    greenlight clock          twelve lines of each kind at most
    greenlight clock --all    every line"""
from greenlight.commands._begun import NOBODY
from greenlight.commands._open_lines import open_lines
from greenlight.commands._unready import EXAM_AFTER_JOBS, EXAM_EVERY_DAYS, days_since_exam
from greenlight.commands._waiting import waiting
from greenlight.commands.begin import UNFILLED
from greenlight.commands.board import late
from greenlight.commands.pace import standing
from greenlight.core import jobs, notes, way
from greenlight.disk import read

MOST = 12     # lines of one kind: a longer list is not read


def arguments(parser):
    parser.add_argument('--all', action='store_true', help='every line, however many')


def run(production, args):
    print(f'{production.name}, {production.now()}')
    quiet = True
    for title, lines in parts(production):
        lines = list(lines)
        if lines:
            quiet = False
            print(f'\n{title}')
            shown = lines if args.all else lines[:MOST]
            print(*(f'  {line}' for line in shown), sep='\n')
            if len(lines) > len(shown):
                print(f'  and {len(lines) - len(shown)} more: greenlight clock --all')
    if quiet:
        print('Nothing waits for you. What can the patron look at in an hour that they cannot see now?')
    print('\nThen answer in writing: greenlight gate hour ' + production.now()[5:13].replace(' ', '-'))


def parts(production):
    running = [r for r in jobs.rows(read(production.board)) if r.runs]
    lines = open_lines(production)
    yield 'TO BEGIN WITH', beginning(production)
    yield f'{production.patron.upper()} SPOKE. When something came of it: greenlight answer SIGN "what"', (x for x in lines if x.kind != 'asked')
    yield 'JOBS IN HAND', (f'{r.who} at {r.place}, {r.stage}{late(production, r)}' for r in running)
    yield 'MAKERS WANT, AND YOU HAVE NOT SIGNED', (f'{w.job}: {w.words}' for w in jobs.wants(read(production.wants)) if not w.signed)
    yield 'ASKED OF DEPARTMENTS, answered the same way', (x for x in lines if x.kind == 'asked')
    yield 'DEPARTMENTS THAT DO NOT GROW', silent(production)
    yield f'BEFORE {production.patron.upper()}, WAITING FOR A WORD', (f'{s.at}  {s.file}' for s in waiting(production))
    yield 'QUESTIONS THAT WAIT', (f'{asked}' for _, asked, answer in notes.questions(read(production.questions)) if not answer)
    yield 'PACE', standing(production)


def beginning(production):
    """The first hours of a new production."""
    work = read(production.the_work)
    if UNFILLED in work or not work:
        yield f'Fill in {production.shown(production.the_work)} with the person who owns the vision. Nobody can begin before.'
    areas = production.area_names()
    if not areas:
        yield 'Lay down the first area: greenlight new area NAME "what happens there"'
    elif not any(way.pieces(read(production.way(a))) for a in areas):
        yield f'Lay down the first piece: greenlight new piece {areas[0]}/NAME "what happens in it"'
    elif not jobs.begun(read(production.begun)):
        yield 'Open the first gate: greenlight gate start PIECE. Then put a job on the board: greenlight board add JOB AREA/PIECE MINUTES "what it hands over"'


def silent(production):
    begun = jobs.begun(read(production.begun))
    for department in production.department_names():
        done = sum(department in b.departments for b in begun)
        if not done:
            continue
        age = days_since_exam(production, department)
        if NOBODY in read(production.journal(department)):
            yield f'{department}: its journal is empty'
        if age is None and done >= EXAM_AFTER_JOBS:
            yield f'{department}: {done} jobs and no exam'
        elif age is not None and age > EXAM_EVERY_DAYS:
            yield f'{department}: no exam for {age} days'

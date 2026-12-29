"""Is everything where the pages say it is?

    greenlight place

Names areas and pieces without a folder or without a row, and, with --heads, pages that don't say what they are."""
import shutil

from greenlight.commands._masters import standing
from greenlight.core import pages, way, wordlist
from greenlight.core.jobs import rows
from greenlight.disk import read


def arguments(parser):
    parser.add_argument('--heads', action='store_true', help='also name every page with a missing or broken head')


def run(production, args):
    print(f'{production.name}: {production.top}')
    found = [*folders(production), *for_departments(production), *order(production), *pieces(production), *board(production), *masters(production), *words(production), *(heads(production) if args.heads else [])]
    for program in ('ffmpeg', 'ffprobe'):
        if not shutil.which(program):
            print(f'note: {program} is not installed; `films` and `first-sight` need it')
    print(*(found or ['Everything is in its place.']), sep='\n')
    return bool(found)


def folders(production):
    for name, folder in production.settings['paths'].items():
        if name in ('vision', 'departments') and not production.folder(name).is_dir():
            yield f'the folder for {name} is missing: {folder}'


def for_departments(production):
    for page in sorted(production.in_this_film.glob('*.md')):
        if page.stem not in production.department_names() and page.stem != 'how-it-works':
            yield f'{production.shown(page)} speaks to a department that does not exist, so nobody is handed it'


def order(production):
    named = [a for a, _ in way.areas(read(production.the_work))]
    there = production.area_names()
    for name in named:
        if name not in there:
            yield f'{production.shown(production.the_work)} names the area `{name}`, and it has no folder: greenlight new area {name} "..."'
    for name in there:
        if name not in named:
            yield f'the area `{name}` has no place in the order of the film: {production.shown(production.the_work)}, "1. {name}: ..."'


def pieces(production):
    for area in production.area_names():
        rows_ = way.pieces(read(production.way(area)))
        listed = {p.piece for p in rows_}
        there = set(production.piece_names(area))
        page = production.shown(production.way(area))
        for name in sorted(there - listed):
            yield f'the piece {area}/{name} has no row in {page}'
        for p in rows_:
            if p.piece not in there and p.state not in ('planned', 'dropped'):
                yield f'{page} says {p.piece} is {p.state}, and it has no folder'
            if p.state not in way.STATES:
                yield f'{page}: `{p.state}` is no state of {p.piece}. There are: {", ".join(way.STATES)}'


def board(production):
    for row in rows(read(production.board)):
        if row.runs and row.place != '-' and not (production.areas / row.place).is_dir():
            yield f'the job {row.who} works at {row.place}, and there is no such place'


def masters(production):
    for m in standing(production):
        for what in (m.program, m.picture):
            if what and not (production.top / what).exists():
                yield f'the master {m.name} names {what}, and it is not there'


def words(production):
    things, signs = wordlist.parse(read(production.words))
    names, page = {t.name for t in things}, production.shown(production.words)
    for line in (*things, *signs):
        for first in line.first:
            if not production.page_named(first):
                yield f'{page} sends people to {first}, and it is not there'
    for thing in things:
        for other in thing.see:
            if other not in names:
                yield f'{page}: {thing.name} points to `{other}`, and that has no line'


def heads(production):
    for top in (production.vision, *([] if production.in_this_film.is_relative_to(production.vision) else [production.in_this_film]), production.departments, production.areas, production.knowledge, production.stock, production.masters, production.verdicts):
        for page in sorted(top.rglob('*.md')):
            for fault in pages.faults(read(page)):
                yield f'{production.shown(page)} {fault}'

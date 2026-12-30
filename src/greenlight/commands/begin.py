"""Hand a maker everything a job needs: vision, place, the patron's words, the departments, open lessons.

    greenlight begin JOB AREA/PIECE DEPARTMENT [DEPARTMENT ...]
    greenlight begin JOB - production          work on the production itself

It is the first thing every maker runs. It is long: a copy lies in the cache, for a window that cuts long texts off. The review gate stays shut for a job that never began."""
from greenlight.commands import _feed
from greenlight.commands._begun import note
from greenlight.commands._handing import (departments, house, idea, lessons, masters, news, own_words, patron_said,
                                          place, vision)
from greenlight.core import pages
from greenlight.core.jobs import NAME
from greenlight.disk import Refusal, read, write

UNFILLED = 'FILL THIS IN'


def arguments(parser):
    parser.add_argument('job', help='a name nobody used before: small letters, digits, dashes')
    parser.add_argument('place', help='AREA/PIECE, AREA, or - for the production itself')
    parser.add_argument('departments', nargs='+', metavar='department')


def run(production, args):
    if not NAME.fullmatch(args.job):
        raise Refusal('A job has a name of small letters, digits and dashes: boat-sound')
    where = production.place(args.place)
    unknown = set(args.departments) - set(production.department_names())
    if unknown:
        raise Refusal(f'No department {", ".join(sorted(unknown))}. There are: {", ".join(production.department_names())}')
    if where != '-' and UNFILLED in read(production.the_work):
        raise Refusal(f'Nobody has said yet what this film is. First fill in {production.shown(production.the_work)} with {production.patron}.')
    note(production, args.job, where, args.departments)
    if where != '-':
        _feed.follow(production, args.job, where, args.departments)
    parts = (vision, place, masters, patron_said, idea, departments, house, lessons, news, own_words)
    text = '\n'.join(line for part in parts for line in part(production, args.job, where, args.departments))
    copy = production.own_cache / 'begin' / f'{args.job}.txt'
    write(copy, text + '\n')
    print(f'{pages.count(text)} words. Does your window cut them off? The whole text lies in {production.shown(copy)}: read it there to its end.\n')
    print(text)

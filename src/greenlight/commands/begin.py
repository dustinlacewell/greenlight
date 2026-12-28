"""Hand a maker everything a job needs: vision, place, the patron's words, the departments, open lessons.

    greenlight begin JOB AREA/PIECE DEPARTMENT [DEPARTMENT ...]
    greenlight begin JOB - production          work on the production itself

It is the first thing every maker runs. The review gate stays shut for a job that never began."""
from greenlight.commands._begun import note
from greenlight.commands._handing import (departments, house, idea, lessons, own_words, patron_said, place, vision)
from greenlight.core.jobs import NAME
from greenlight.disk import Refusal, read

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
    for part in (vision, place, patron_said, idea, departments, house, lessons, own_words):
        for line in part(production, args.job, where, args.departments):
            print(line)

"""Is the week's token budget used evenly?

    greenlight pace 41        41 per cent is used; writes a row and says what follows
    greenlight pace           where the line stands now

Needs week.starts and week.ends in greenlight.json."""
from greenlight.core import pace
from greenlight.core.pages import top
from greenlight.disk import Refusal, append_line, read, rewrite

TITLE = top("how much of the week's budget is used", 'raw', 'recorded', 'written by greenlight pace', 'Pace') + \
    '| when | used | line | what follows |\n|---|---|---|---|\n'


def arguments(parser):
    parser.add_argument('used', nargs='?', type=float, metavar='PER_CENT')


def wanted(production):
    week = production.settings['week']
    starts, ends = (production.when(week[k]) if week[k] else None for k in ('starts', 'ends'))
    return pace.line(starts, ends, week['aim'], production.clock(), week['from']) if starts and ends else None


def run(production, args):
    line = wanted(production)
    if line is None:
        raise Refusal('No week is set. Write week.starts and week.ends into greenlight.json: "2027-03-01 09:00"')
    if args.used is None:
        print(f'{line:.0f} per cent should be used by now.')
        return
    follows = pace.follows(args.used, line)
    if not production.pace.exists():
        rewrite(production.pace, lambda text: text or TITLE)
    append_line(production.pace, f'| {production.now()} | {args.used:.0f} % | {line:.0f} % | {follows} |\n')
    print(f'{args.used:.0f} per cent used, the line stands at {line:.0f}: {follows}')


def standing(production):
    """One line for the clock, when a week is set"""
    line = wanted(production)
    if line is None:
        return
    rows = [r for r in read(production.pace).split('\n') if r.startswith('| 2')]
    last = f'last row: {rows[-1].strip("| ")}' if rows else 'nobody has written it down yet'
    yield f'{line:.0f} per cent should be used by now; {last}. greenlight pace NUMBER'

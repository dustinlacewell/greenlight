"""Is the token budget used evenly, the week's and that of the five hours that run?

    greenlight pace           asks what the site last heard of the plan, writes a row and says what follows
    greenlight pace 41        41 per cent of the week is used: for when the site doesn't know it

The line is that of week.starts and week.ends in greenlight.json; without them, of the week the plan itself counts."""
from greenlight.commands._allowance import allowance
from greenlight.core import pace
from greenlight.core.pages import top
from greenlight.disk import TEXT, Refusal, append_line, change_page, read

TITLE = top("how much of the week's budget is used", 'raw', 'recorded', 'written by greenlight pace', 'Pace') + \
    '| when | used | line | what follows |\n|---|---|---|---|\n'


def arguments(parser):
    parser.add_argument('used', nargs='?', type=float, metavar='PER_CENT')


def wanted(production, known=None):
    """Where the week should stand now. The settings of a week that is over give way to what the site heard."""
    week, now = production.settings['week'], production.clock()
    starts, ends = (production.when(week[k]) if week[k] else None for k in ('starts', 'ends'))
    if starts and ends and not (known and now >= ends):
        return pace.line(starts, ends, week['aim'], now, week['from'])
    return pace.line(known.week.resets - pace.WEEK, known.week.resets, week['aim'], now) if known else None


def run(production, args):
    known = allowance(production)
    line = wanted(production, known)
    if line is None:
        raise Refusal('No week is set. Write week.starts and week.ends into greenlight.json: "2027-03-01 09:00"')
    if args.used is None and not known:
        print(f'{line:.0f} per cent should be used by now.')
        return
    if args.used is None:
        print(*lines(production, known, line), sep='\n')
    used = known.week.used if args.used is None else args.used
    follows = verdict(known, used, line)
    if not production.pace.exists():
        change_page(production.pace, TEXT, lambda text: text or TITLE)
    append_line(production.pace, f'| {production.now()} | {used:.0f} % | {line:.0f} % | {follows} |\n')
    print(f'{used:.0f} per cent used, the line stands at {line:.0f}: {follows}')


def verdict(known, used, line):
    """The nearer limit goes first: a week with room left is no use while the five hours run out."""
    if known and known.five and pace.short(*known.five, known.at):
        return f'the five hours run out: begin nothing new until {pace.clock(known.five.resets, known.at)}'
    return pace.follows(used, line)


def lines(production, known, line):
    """The week and the five hours, as the site heard them"""
    yield pace.said('The week', *known.week, known.at, pace.WEEK, line)
    if known.five:
        yield pace.said('These five hours', *known.five, known.at, pace.FIVE)


def standing(production):
    """For the clock: what the site heard, else one line when a week is set"""
    known = allowance(production)
    line = wanted(production, known)
    if known:
        yield from lines(production, known, line)
        yield f'{verdict(known, known.week.used, line)}. To write it down: greenlight pace'
        return
    if line is None:
        return
    rows = [r for r in read(production.pace).split('\n') if r.startswith('| 2')]
    last = f'last row: {rows[-1].strip("| ")}' if rows else 'nobody has written it down yet'
    yield f'{line:.0f} per cent should be used by now; {last}. greenlight pace NUMBER'

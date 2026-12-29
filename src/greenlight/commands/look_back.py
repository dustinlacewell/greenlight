"""What a maker learned and won in a job, and what others were asked to change.

    greenlight look-back JOB                lays down the page to fill in, or says what it still lacks
    greenlight look-back                    every open line that asks something of a department
    greenlight look-back --of DEPARTMENT    the open lines of one department

Answer an open line with `greenlight answer SIGN "changed: FILE"`."""
from greenlight.commands import _feed
from greenlight.commands._hand_ins import account
from greenlight.core import feed, jobs, lookbacks, told
from greenlight.core.signs import sign
from greenlight.disk import Refusal, read, write


def arguments(parser):
    parser.add_argument('job', nargs='?')
    parser.add_argument('--of', metavar='DEPARTMENT')


def run(production, args):
    if not args.job:
        names = [args.of] if args.of else production.department_names()
        for page, line in open_lines(production, names):
            print(f'{sign(line)}  {line[6:]}  (asked by {page.stem})')
        return 0
    begun = jobs.newest_begun(read(production.begun), args.job)
    if not begun:
        raise Refusal(f'`{args.job}` never began: greenlight begin {args.job} PLACE DEPARTMENT')
    page = production.look_back(args.job)
    if not page.exists():
        write(page, lookbacks.form(args.job, production.now().split()[0]))
        print(f'Fill in {production.shown(page)}, then call this again.')
        return 0
    missing = account(production, args.job).lacks
    print(*(missing or [f'It is whole. Hand in the piece with it: greenlight hand-in {args.job} FILE']), sep='\n')
    never_opened(production, args.job)
    return bool(missing)


def never_opened(production, job):
    """Comments on their own posts that nobody opened. Shown, and no answer is demanded."""
    events = _feed.events(production)
    posts = {e.id: e for e in events}
    left = told.unopened(events, job, _feed.marks(production, job)['opened'])
    if left:
        print(f'\nComments on your posts that you never opened. No answer is demanded. greenlight feed open {job} ID')
        print(*(f'- {e.who} on {feed.label(posts[e.of])}: {e.words}  [{e.of}]' for e in left), sep='\n')


def open_lines(production, names):
    """[(page, line)], newest page first"""
    pages = sorted(production.look_backs.glob('*.md'), key=lambda p: -p.stat().st_mtime)
    return [(p, line) for p in pages for line in lookbacks.open_lines(read(p), production.department_names())
            if set(lookbacks.asked_of(line, production.department_names())) & set(names)]

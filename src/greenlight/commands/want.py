"""Say what you want from a job that nobody ordered; the director signs what goes into the work.

    greenlight want JOB "I want ..."
    greenlight want                        what is wanted and not signed yet
    greenlight want --sign JOB             yes: do it"""
from greenlight.core import jobs
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Refusal, append_line, change_page, read

TITLE = top('what makers want to do that nobody ordered', 'raw', 'recorded', 'written by greenlight want', 'Wants')


def arguments(parser):
    parser.add_argument('job', nargs='?')
    parser.add_argument('words', nargs='?')
    parser.add_argument('--sign', metavar='JOB')


def run(production, args):
    if args.sign:
        return sign(production, args.sign)
    if not args.job:
        return show(production)
    words = one_line(args.words or '')
    if len(words.split()) < 5:
        raise Refusal('Say it in a sentence: greenlight want JOB "I want ..."')
    if not production.wants.exists():
        change_page(production.wants, TEXT, lambda text: text or TITLE)
    append_line(production.wants, f'- [ ] {production.now()} | {args.job} | {words}\n')
    print('written down; the director sees it in greenlight clock')


def show(production):
    for want in jobs.wants(read(production.wants)):
        if not want.signed:
            print(f'{want.job}: {want.words}')


def sign(production, job):
    waiting = [w for w in jobs.wants(read(production.wants)) if w.job == job and not w.signed]
    if not waiting:
        raise Refusal(f'`{job}` has no want that waits.')

    def signed(text):
        for want in waiting:
            text = text.replace(want.line, want.line.replace('- [ ]', '- [x]', 1), 1)
        return text
    change_page(production.wants, TEXT, signed)
    print(*(f'signed: {w.words}' for w in waiting), sep='\n')

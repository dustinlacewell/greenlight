"""Every job in hand: who has it, since when, for how long.

    greenlight board                                             what runs, and what is late
    greenlight board add JOB AREA/PIECE MINUTES "what it hands over"
    greenlight board JOB taken|back|dropped|waits|parked         the job's new stage; any other words mean it runs"""
from greenlight.commands import _feed
from greenlight.core import jobs, times
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Refusal, change_page, read

TITLE = top('every job in hand, who has it, when it began, how many minutes it may take', 'raw', 'checked', 'written by greenlight board', 'The board') + \
    '| place | stage | who | began | minutes | what it hands over |\n|---|---|---|---|---|---|\n'


def arguments(parser):
    parser.add_argument('words', nargs='*', metavar='add JOB PLACE MINUTES WHAT | JOB STAGE')


def run(production, args):
    if not args.words:
        return show(production)
    if args.words[0] == 'add':
        return add(production, *args.words[1:])
    if len(args.words) != 2:
        raise Refusal('greenlight board JOB STAGE')
    return move(production, *args.words)


def show(production):
    listed = jobs.rows(read(production.board))
    rows = [r for r in listed if r.runs]
    for row in rows:
        print(f'{row.who} at {row.place}, {row.stage}{late(production, row)}: {row.hands_over}')
    if not rows:
        print('Nothing runs.')
    for row in listed:
        if row.stage == jobs.PARKED:
            print(f'{row.who} at {row.place}, parked: {row.hands_over}')


def late(production, row):
    if (waits := _feed.asleep(production, row.who)) is not None:
        return f', asleep, waits for {waits}' if waits else ', asleep'
    began = production.when(row.began)
    minutes = times.minutes_between(began, production.clock()) if began else 0
    if minutes < 0:
        return f', begins in {-minutes} minutes'
    return f', LATE by {minutes - row.minutes} minutes' if minutes > row.minutes else f', {minutes} of {row.minutes} minutes'


def add(production, job='', place='', minutes='', *hands_over):
    if not (hands_over and minutes.isdigit() and jobs.NAME.fullmatch(job)):
        raise Refusal('greenlight board add JOB AREA/PIECE MINUTES "what it hands over"')
    row = jobs.Row(production.place(place), 'at work', job, production.now(), int(minutes), one_line(' '.join(hands_over)))

    def added(text):
        text = text or TITLE
        if any(r.who == job for r in jobs.rows(text)):
            raise Refusal(f'`{job}` stands on the board already. A name is never used twice.')
        return text.rstrip('\n') + f'\n{row}\n'
    change_page(production.board, TEXT, added)
    print(f'{job} is on the board. The first line of its brief: greenlight begin {job} {place} DEPARTMENT')


def move(production, job, stage):
    def moved(text):
        text = jobs.with_stage(text, job, one_line(stage).replace('|', '/'), production.now())
        if text is None:
            raise Refusal(f'`{job}` is not on the board.')
        return text
    change_page(production.board, TEXT, moved)
    print(f'{job}: {stage}')

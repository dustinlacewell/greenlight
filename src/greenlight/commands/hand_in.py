"""Give a finished piece to the director, together with what was learned and won in making it.

    greenlight hand-in JOB FILE [FILE ...]     a film, a picture, a sound, a page
    greenlight hand-in JOB                     what this job handed in, and which lines of our pages it changed
    greenlight hand-in                         everything that was handed in, newest first

It says no until the look-back (`greenlight look-back JOB`) is written for this very piece and ends with "We learned ..., so from
now on ...", until a page that the next maker is handed is truly different, and until each thing that was won lies where others can
call it. Each piece needs its own. This is between the maker and the director: the patron is told nothing of it."""
import json

from greenlight.commands._hand_ins import account, newest, records
from greenlight.core import lookbacks
from greenlight.disk import Refusal, mark, write


def arguments(parser):
    parser.add_argument('job', nargs='?')
    parser.add_argument('files', nargs='*', metavar='file')


def run(production, args):
    if not args.job:
        for r in reversed(records(production)):
            print(f'{r["at"][:16]}  {r["job"]}: {", ".join(f["path"] for f in r["files"])}\n  {r["learned"]}')
    elif not args.files:
        show(newest(production, args.job) or none_yet(production, args.job))
    else:
        hand_in(production, args.job, [production.file(f) for f in args.files])


def hand_in(production, job, files):
    owes = account(production, job)
    if owes.lacks:
        raise Refusal('\n- '.join(['Not handed in:', *owes.lacks]))
    page = production.look_back(job)
    record = {
        'job': job, 'at': production.now(), 'since': f'{owes.since:%Y-%m-%d %H:%M}',
        'files': [{'path': name, 'mark': mark(path)} for path, name in files],
        'lookBack': production.shown(page), 'backMark': mark(page), 'learned': lookbacks.learned(owes.text),
        'changed': owes.changed, 'nothingNew': '' if owes.changed else lookbacks.nothing_new(owes.text),
        'won': owes.won, 'nothingWon': '' if owes.won else lookbacks.nothing_won(owes.text),
    }
    write(production.hand_ins / f'{production.clock():%Y-%m-%d-%H%M%S}-{job}.json', json.dumps(record, ensure_ascii=False, indent=1) + '\n')
    show(record)
    print(f'The director looks at it next: greenlight gate review {job}')


def show(record):
    print(f'handed in {record["at"][:16]}:', *(f['path'] for f in record['files']))
    print(record['learned'])
    for c in record['changed']:
        print(f'\nchanged: {c["path"]}', *([c['diff']] if c['diff'] else []), sep='\n')
    for w in record.get('won', []):
        print(f'\nwon: {w["what"]}\n  kept: {w["path"]}')
    print(*(record[k] for k in ('nothingNew', 'nothingWon') if record.get(k)), sep='\n')


def none_yet(production, job):
    raise Refusal('\n- '.join([f'{job} has handed in nothing yet.', *account(production, job).lacks]))

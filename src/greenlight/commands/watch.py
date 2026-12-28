"""Wait until the patron writes, answers, grades or gives a heart, and say what it is.

    greenlight watch                    waits up to 9 minutes
    greenlight watch --wait 0           what came since you last asked

Nothing is lost between two calls. Exit code 1: nothing came."""
import json
import time

from greenlight.commands._waiting import all_verdicts, hearts
from greenlight.core import notes
from greenlight.disk import read, write

LOOK_EVERY = 3


def arguments(parser):
    parser.add_argument('--wait', type=float, default=540, metavar='SECONDS')


def run(production, args):
    kept = production.own_cache / 'watch.json'
    end = time.time() + args.wait
    if not kept.exists():
        remember(kept, spoken(production))
        print('From now on nothing of theirs is missed.')
    while True:
        before, now = set(json.loads(read(kept) or '[]')), spoken(production)
        new = [line for line in now if line not in before]
        if new:
            remember(kept, now)
            print(*new, sep='\n')
            return 0
        if time.time() >= end:
            print('Nothing new.')
            return 1
        time.sleep(min(LOOK_EVERY, max(.05, end - time.time())))


def remember(page, lines):
    write(page, json.dumps(lines, indent=1, ensure_ascii=False) + '\n')


def spoken(production):
    """Everything the patron has said, one line each"""
    out = [f'note, {n.about}: {n.words} ({n.at})' for n in notes.notes(read(production.notes))]
    out += [f'answer to "{asked}": {answer}' for _, asked, answer in notes.questions(read(production.questions)) if answer]
    out += [f'verdict, {v.grade}: "{v.words}" {v.file} ({v.at})' for _, v in all_verdicts(production)]
    return out + [f'heart: {h.get("file")} ({h.get("at")})' for h in hearts(production)]

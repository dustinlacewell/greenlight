"""Wait until the patron writes, comments, answers, grades, gives a heart or brings a file, and say what it is.

    greenlight watch                    waits up to 9 minutes
    greenlight watch --wait 0           what came since you last asked

Each thing is handed out once, whole. What was handed out is remembered on the disk, so nothing is lost between two calls.
While they are still writing it waits for a short silence. Exit code 1: nothing came."""
import json
import sys
import time

from greenlight.commands import _feed
from greenlight.commands._waiting import all_verdicts, hearts
from greenlight.core import feed, notes
from greenlight.disk import read, write

LOOK_EVERY, SILENCE = 3, 12


def arguments(parser):
    parser.add_argument('--wait', type=float, default=540, metavar='SECONDS')


def run(production, args):
    kept = production.own_cache / 'watch.json'
    end = time.time() + args.wait
    if not kept.exists():
        remember(kept, spoken(production))
        print('From now on nothing of theirs is missed.')
    before, last, since = set(json.loads(read(kept))), [], time.time()
    while True:
        new = [line for line in look(production) if line not in before]
        if new != last:
            last, since = new, time.time()
        over = time.time() >= end
        if new and (over or time.time() - since >= SILENCE):
            print(*new, sep='\n')
            sys.stdout.flush()
            remember(kept, sorted(before | set(new)))     # after they were printed: rather one twice than one lost
            return 0
        if over:
            print('Nothing new.')
            return 1
        time.sleep(min(LOOK_EVERY, max(.05, end - time.time())))


def remember(page, lines):
    write(page, json.dumps(lines, indent=1, ensure_ascii=False) + '\n')


def look(production):
    """Nothing, while somebody is in the middle of writing a page"""
    try:
        return spoken(production)
    except (OSError, ValueError):
        return []


def spoken(production):
    """Everything the patron has said and brought, one line each"""
    out = [f'note, {n.about}: {n.words} ({n.at})' for n in notes.notes(read(production.notes))]
    out += comments(production)
    out += [f'answer to "{asked}": {answer}' for _, asked, answer in notes.questions(read(production.questions)) if answer]
    out += [f'verdict, {v.grade}: "{v.words}" {v.work} ({v.at})' + (f' {v.pictures}' if v.pictures else '') for _, v in all_verdicts(production)]
    out += [f'heart: {h.get("file")} ({h.get("at")})' for h in hearts(production)]
    return out + [f'file: {production.shown(p)} ' + (production.what(p) if p.suffix == '.md' else f'({p.stat().st_size / 1e6:.1f} MB)') for p in production.brought()]


def comments(production):
    """What they said in the feeds, with what they said it to"""
    events = _feed.events(production)
    known = {e.id: e for e in events}
    for e in events:
        if e.who == feed.PATRON and e.what == 'comment' and (post := known.get(e.of)):
            to = known.get(e.to)
            second = f' at second {e.at:g}' if e.at is not None else ''
            answers = f', to {to.who}: "{to.words}"' if to else ''
            pictures = ''.join(f' {{picture {p}}}' for p in e.pictures)
            yield f'comment, {e.place}, under {post.who}\'s {post.kind} {feed.label(post)}{second}{answers}: {e.words}{pictures} ({e.when[:16].replace("T", " ")})  [{e.id}]'

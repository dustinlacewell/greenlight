"""Wait until the patron writes, comments, answers, grades, gives a heart or brings a file, and say what it is.

    greenlight watch                    waits up to 9 minutes
    greenlight watch --wait 0           what came since you last asked
    greenlight watch --json             all there is, each with its id, for the site

Each thing is handed out once, whole. What was handed out is remembered on the disk, so nothing is lost between two calls.
While they are still writing it waits for a short silence. Exit code 1: nothing came.

With --json nothing is remembered: whoever reads keeps what they had. One line lists all there is, and again whenever
something is new, until the wait is over (docs/formats/inbox.md)."""
import json
import sys
import time
from dataclasses import asdict

from greenlight.commands import _feed
from greenlight.commands._waiting import all_verdicts, hearts
from greenlight.core import feed, notes, said
from greenlight.disk import read, write

LOOK_EVERY, SILENCE = 3, 12


def arguments(parser):
    parser.add_argument('--wait', type=float, default=540, metavar='SECONDS')
    parser.add_argument('--json', action='store_true')


def run(production, args):
    return lists(production, args.wait) if args.json else tells(production, args.wait)


def lists(production, wait):
    end = time.time() + wait
    printed, last, since = None, None, time.time()
    while True:
        now = look(production)
        if now is not None and now != last:
            last, since = now, time.time()
        over = time.time() >= end
        if last is not None and names(last) != printed and (over or time.time() - since >= SILENCE):
            print(json.dumps([asdict(one) for one in last], ensure_ascii=False), flush=True)
            printed = names(last)
        if over:
            return 0 if printed is not None else 1
        time.sleep(min(LOOK_EVERY, max(.05, end - time.time())))


def names(all_said):
    return [one.id for one in all_said]


def tells(production, wait):
    kept = production.own_cache / 'watch.json'
    end = time.time() + wait
    if not kept.exists():
        remember(kept, lines(production))
        print('From now on nothing of theirs is missed.')
    before, last, since = set(json.loads(read(kept))), [], time.time()
    while True:
        new = [one.words for one in look(production) or [] if one.words not in before]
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
    """None, while somebody is in the middle of writing a page"""
    try:
        return spoken(production)
    except (OSError, ValueError):
        return None


def lines(production):
    return [one.words for one in spoken(production)]


def spoken(production):
    """Everything the patron has said and brought"""
    out = [said.note(n) for n in notes.notes(read(production.notes))]
    out += comments(production)
    out += [said.answer(sign, asked, answer) for sign, asked, answer in notes.questions(read(production.questions)) if answer]
    # newest first on their page: counted from the oldest, so that a name stays
    out += [said.verdict(page.stem, v) for page, v in reversed(all_verdicts(production))]
    out += [said.heart(h) for h in hearts(production)]
    out += [said.brought(production.shown(p), p.stat().st_size, production.what(p) if p.suffix == '.md' else f'({p.stat().st_size / 1e6:.1f} MB)')
            for p in production.brought()]
    return said.numbered(out)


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
            words = f'comment, {e.place}, under {post.who}\'s {post.kind} {feed.label(post)}{second}{answers}: {e.words}{pictures} ({e.when[:16].replace("T", " ")})  [{e.id}]'
            yield said.Said(f'comment:{e.id}:{e.when}', words)

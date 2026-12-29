"""The files of the feeds: one `room/feed.jsonl` for each piece, and for each maker a page of what they were told, in the cache."""
import json
import os
import re
import sys
from contextlib import contextmanager

from greenlight.core import feed, told
from greenlight.disk import Refusal, alone, append_line, read, write

ME = 'GREENLIGHT_ME'
FRESH = {'follows': [], 'names': [], 'told': {}, 'opened': [], 'together_at': 0}


def events(production):
    """Everything that happened on every piece, oldest first."""
    found = [e for place, page in production.feeds() for e in feed.parse(read(page), place)]
    return sorted(found, key=lambda e: e.when)


def marks(production, me):
    """follows: places. names: departments. told: {id: when}. opened: ids. together_at: when the rest was last told."""
    try:
        kept = json.loads(read(production.told(me)) or '{}')
    except ValueError:
        kept = {}
    return {**json.loads(json.dumps(FRESH)), **kept}


@contextmanager
def changing(production, me, patience=5):
    """The marks of one maker, for one program at a time; written back at the end."""
    if not re.fullmatch(r'[\w-]+', me):
        raise Refusal(f'Not a name: {me}')
    with alone(production.told(me), patience):
        kept = marks(production, me)
        before = json.dumps(kept)
        yield kept
        if json.dumps(kept) != before:
            write(production.told(me), json.dumps(kept, indent=1))


def add(production, who, place, what, words='', follows=False, **more):
    """One at a time for each maker, so that no name of an event is given twice."""
    with changing(production, who) as kept:
        when = f'{production.clock():%Y-%m-%dT%H:%M:%S}'
        event = feed.Event(feed.next_id(events(production), who), when, who, what, place, words=words, **more)
        append_line(production.feed(place), feed.line(event))
        if follows:
            _follow(kept, place)
    return event


def hand_over(production, me, posted=False, patience=5):
    """The lines that are due now. They count as told before anybody prints them: rather one lost than each one again and again."""
    all_ = events(production)
    if not all_:
        return []
    with changing(production, me, patience) as kept:
        now = int(production.clock().timestamp())
        due = told.due(all_, me, kept['follows'], kept['told'], kept['together_at'], now, kept['names'], posted)
        kept['told'].update(dict.fromkeys(due.ids, now))
        kept['together_at'] = due.together_at
    return due.lines


def follow(production, me, place, departments=()):
    with changing(production, me) as kept:
        _follow(kept, place)
        new = {*departments} - {*kept['names']}
        kept['names'] = sorted({*kept['names'], *new})
        # what a department was called for elsewhere before this maker came is not theirs any more
        now = int(production.clock().timestamp())
        old = [e.id for e in events(production) if e.place != place and told.named(e.words, new) and not told.named(e.words, {me})]
        kept['told'] = {**dict.fromkeys(old, now), **kept['told']}


def _follow(kept, place):
    if place not in kept['follows']:
        kept['follows'].append(place)


def leave(production, me, place):
    with changing(production, me) as kept:
        kept['follows'] = [p for p in kept['follows'] if p != place]


def beneath(production):
    """What waits for the maker of this shell, beneath the answer of any command. On the error stream, so that it stays
    out of files and pipes. It never fails: a fault here must not stop a command somebody is using."""
    me = os.environ.get(ME, '').strip()
    if not me or not production:
        return
    try:
        lines = hand_over(production, me, patience=.05)
    except (Refusal, OSError, ValueError, KeyError, TypeError, AttributeError):
        return
    if lines:
        sys.stdout.flush()
        print(f'\n--- {me}, this waits for you. Open one: greenlight feed open {me} ID', *lines, sep='\n', file=sys.stderr)

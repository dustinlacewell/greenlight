"""What makers handed in, and what a job still owes before it may hand in (docs/formats/hand-ins.md)."""
import json
from dataclasses import dataclass, field

from greenlight.commands._difference import difference
from greenlight.core import jobs, lookbacks
from greenlight.disk import mark, mtime, read


@dataclass
class Account:
    """What a job learned, changed and won since it began, or since it last handed something in."""
    since: object
    lacks: list
    text: str = ''
    changed: list = field(default_factory=list)     # {path, mark, diff}
    won: list = field(default_factory=list)         # {what, path}


def records(production):
    """Oldest first"""
    return [json.loads(read(p)) for p in sorted(production.hand_ins.glob('*.json'))]


def stands(production, path):
    """The hand-in of exactly this file, whatever it is called now, or None."""
    hash_ = mark(path)
    return next((r for r in reversed(records(production)) if any(f['mark'] == hash_ for f in r['files'])), None)


def newest(production, job):
    return next((r for r in reversed(records(production)) if r['job'] == job), None)


def account(production, job):
    begun = jobs.newest_begun(read(production.begun), job)
    if not begun:
        return Account(None, [f'the maker of {job} never ran `greenlight begin`, so the vision, the place and the craft were not read'])
    before = [r for r in records(production) if r['job'] == job]
    since = max(filter(None, (production.when(t[:16]) for t in (begun.at, *(r['at'] for r in before)))))
    page = production.look_back(job)
    text = read(page)
    if not text:
        return Account(since, [f'no look-back of this job: greenlight look-back {job}'])
    fresh = mtime(page) >= since.timestamp() and mark(page) not in {r['backMark'] for r in before}
    told = {(c['path'], c.get('mark')) for r in before for c in r['changed']}
    changed = [c for c in changes(production, text, since) if (c['path'], c['mark']) not in told]
    won = kept(production, text, since)
    return Account(since, list(lookbacks.lacks(text, fresh, len(changed), len(won))), text, changed, won)


def changes(production, text, since):
    """The pages a look-back names that the next maker is handed, and that are truly different."""
    found = {production.page_named(name) for name in lookbacks.changed_files(text)} - {None}
    differences = ((path, difference(production, path, since)) for path in sorted(found) if production.hands_on(path))
    return [{'path': production.rel(path), 'mark': mark(path), 'diff': diff} for path, diff in differences if diff is not None]


def kept(production, text, since):
    """Of the things won, those that stand new or better where others can call them."""
    found = ((what, production.page_named(name)) for what, name in lookbacks.won(text))
    return [{'what': what, 'path': production.rel(path)} for what, path in found
            if path and production.keeps(path) and difference(production, path, since) is not None]

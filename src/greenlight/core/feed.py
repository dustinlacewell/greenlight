"""What happened on a piece, as plain data: one line of `room/feed.jsonl` is one event (docs/formats/feed.md)."""
import json
import re
from dataclasses import dataclass, fields, replace
from datetime import datetime

KINDS = {'previz': 'a previz', 'test': 'a test', 'study': 'a study', 'question': 'a question', 'take': 'a take'}
PATRON = 'patron'       # how the person who owns the vision is called in every feed, whatever greenlight.json calls them


@dataclass(frozen=True)
class Event:
    id: str                     # rope-light-3: the third thing rope-light did in any feed
    when: str                   # 2027-03-02T14:03:05
    who: str
    what: str                   # post, comment, or took: "this comment changed my work"
    place: str = ''             # the folder says it, so the line does not
    of: str = ''                # comment: the post it stands under; took: the comment
    to: str = ''                # comment: the comment it answers
    kind: str = ''              # of a post, one of KINDS
    file: str = ''
    at: float | None = None     # the second of the film a comment speaks of
    words: str = ''
    pictures: tuple = ()        # pictures that came with a comment
    touches: tuple = ()         # of a post: the departments it touches
    asks: str = ''              # of a post: what it asks of them


WRITTEN = [f.name for f in fields(Event) if f.name != 'place']


def line(event):
    said = {name: value for name in WRITTEN if (value := getattr(event, name)) not in ('', None, ())}
    return json.dumps(said, ensure_ascii=False)


def parse(text, place=''):
    """The events of one feed. A line that is no event is passed over: one broken line must not hide the others."""
    out = []
    for written in text.split('\n'):
        try:
            given = {k: v for k, v in json.loads(written).items() if k in WRITTEN}
            out.append(replace(Event(**given), place=place, pictures=tuple(given.get('pictures', ())), touches=tuple(given.get('touches', ()))))
        except (ValueError, TypeError, AttributeError):
            continue
    return out


WORDS = 5       # fewer say too little to judge by
HELD = 60 * 60  # seconds: longer than the director's program holds a sleeping maker


def judged_by(words):
    """A sentence one can decide by whether to look"""
    return len(words.split()) >= WORDS


def sleeping(asleep, woke, now):
    """`asleep`: as the maker's page holds it. `woke`: when it was woken or let go of last, or ''. What it waits for;
    None: it is not asleep."""
    try:
        since = datetime.fromisoformat(asleep['since'])
        waits = str(asleep.get('waits', ''))
    except (TypeError, KeyError, ValueError, AttributeError):
        return None
    return waits if (now - since).total_seconds() < HELD and str(woke) < asleep['since'] else None


def next_id(events, who):
    taken = [int(m[1]) for e in events if (m := re.fullmatch(re.escape(who) + r'-(\d+)', e.id))]
    return f'{who}-{max(taken, default=0) + 1}'


def post_of(events, name):
    """The post of this name; for a comment, the post it stands under. None: nobody made it."""
    named = next((e for e in events if e.id == name and e.what in ('post', 'comment')), None)
    return named and next((e for e in events if e.id == (named.of or named.id) and e.what == 'post'), None)


def label(post):
    """A post in a few signs: the name of its file, or how it begins."""
    words = ' '.join(post.words.split())
    return post.file.rsplit('/', 1)[-1] or '"' + (words if len(words) < 60 else words[:57].rsplit(' ', 1)[0] + ' ...') + '"'

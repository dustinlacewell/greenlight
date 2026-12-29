"""Who is told of what in the feeds, and when. Pure: events in, lines out.

At once: a comment on one's own post, an answer to one's own comment, one's own name (`@rope-light`, or a department of
one's own), and the patron and the director on a piece one follows.
Together, every quarter of an hour at most or when one posts something: what the others post and say on pieces one follows.
Nobody is told of their own doings."""
import re
from collections import Counter, namedtuple

from greenlight.core.feed import KINDS, PATRON, label

EVERY, MOST = 15 * 60, 5
LEADS = (PATRON, 'director')
Told = namedtuple('Told', 'lines ids together_at')       # ids: what counts as told now, also behind "and 3 more"


def named(words, names):
    return any(re.search(rf'(?<![\w@])@{re.escape(name)}(?![\w-])', words, re.I) for name in names)


def reason(event, known, me, names, follows):
    """own, answered, called, lead: at once. rest: later. Empty: this is not for me."""
    post = known.get(event.of or event.id)
    if event.who == me or event.what not in ('post', 'comment') or not post:
        return ''
    if event.to in known and known[event.to].who == me:
        return 'answered'
    if event.what == 'comment' and post.who == me:
        return 'own'
    if named(event.words, {me, *names}):
        return 'called'
    if event.place not in follows:
        return ''
    return 'lead' if event.who in LEADS else 'rest'


def tell(group, post, why, me, comments):
    """One line for one post, however many spoke under it."""
    if post in group:
        many = f'. {comments} comment{"s" if comments > 1 else ""}' if comments else ''
        calls = ' and calls you' if why == 'called' else ''
        return f'{post.who} posted {KINDS.get(post.kind, "a " + post.kind)}{calls}: {label(post)}{many}  [{post.id}]'
    does = {'called': 'called you under', 'answered': 'answered you under'}.get(why, 'commented on')
    whose = 'your' if post.who == me else f"{post.who}'s"
    return f'{", ".join(dict.fromkeys(e.who for e in group))} {does} {whose} {post.kind} {label(post)}  [{post.id}]'


def due(events, me, follows, told, together_at, now, names=(), posted=False, most=MOST):
    """events: of all pieces, oldest first. told: ids told before. together_at, now: seconds. most=None: every line."""
    known = {e.id: e for e in events if e.what in ('post', 'comment')}
    comments = Counter(e.of for e in events if e.what == 'comment')
    late = posted or now - together_at >= EVERY
    groups = {}
    for e in events:
        why = '' if e.id in told else reason(e, known, me, names, follows)
        if why and (late or why != 'rest'):
            groups.setdefault((why == 'rest', e.of or e.id, why), []).append(e)
    in_turn = sorted(groups.items(), key=lambda found: found[0][0])
    lines = [tell(group, known[post], why, me, comments[post]) for (_, post, why), group in in_turn]
    if most and len(lines) > most:
        lines = lines[:most] + [f'and {len(lines) - most} more: greenlight feed waiting {me} --all']
    return Told(lines, [e.id for group in groups.values() for e in group], now if any(rest for rest, _, _ in groups) else together_at)


def unopened(events, me, opened):
    """Comments on one's own posts that one never opened"""
    mine = {e.id for e in events if e.what == 'post' and e.who == me}
    return [e for e in events if e.what == 'comment' and e.of in mine and e.who != me and e.id not in opened]

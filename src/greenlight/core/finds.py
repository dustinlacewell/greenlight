"""From the scores of passages and pages to a short answer. Pure.

The weights were found on questions that makers of one film really had, with the pages that would have answered them. What helped
most: the pages that stand (a master, a card, a handbook, the patron's words) come before the library and old talk."""
from typing import NamedTuple

WHOLE_PAGE, HEAD = 1, .5                        # a passage gains from its whole page, and from what the page says it is
OTHER_NAMES, NAMED = .2, .3                     # weight of names out of the word list; lift of the pages it names
LESS = {'facts': .7, 'happened': .5}            # the library and old talk are many and loud
FIRST, EACH, MORE = 5, 3, 20
GROUPS = ('stands', 'rules', 'faults', 'craft', 'facts', 'happened')
STANDING = ('stands', 'rules', 'faults', 'craft')


class Spot(NamedTuple):
    """A passage as the index knows it"""
    page: int
    line: int
    heading: str
    fault: bool


class Find(NamedTuple):
    page: int
    line: int
    group: str


def group(kind, fault):
    """A fault told in the craft or on a card is a fault first"""
    return 'faults' if fault and kind in ('craft', 'stands') else kind


def asked(need, others):
    """{word: weight}: the words of the need, and faintly the other names of the things in it"""
    return dict.fromkeys(others, OTHER_NAMES) | dict.fromkeys(need, 1)


def lifts(first_pages):
    """{page: 0..1}: what a page gains because the word list names it. Less for the second thing, less for its second page.
    `first_pages`: [(rank of the thing, its pages)]"""
    out = {}
    for rank, pages in first_pages:
        for k, page in enumerate(pages):
            out[page] = max(out.get(page, 0), NAMED / (1 + rank) / (1 + .5 * k))
    return out


def rank(spots, kinds, passages, pages, heads, lifted):
    """[(score, Find)], the best first. `spots`: {passage: Spot}; `kinds`: {page: group}; the three scores: {number: score}"""
    raw = {}
    for n, spot in spots.items():
        score = passages.get(n, 0) + WHOLE_PAGE * pages.get(spot.page, 0) + HEAD * heads.get(spot.page, 0)
        if score > 0:
            raw[n] = score
    top = max(raw.values(), default=0)
    out = []
    for n, score in raw.items():
        spot = spots[n]
        its_group = group(kinds[spot.page], spot.fault)
        out.append((n, (score + top * lifted.get(spot.page, 0)) * LESS.get(its_group, 1), Find(spot.page, spot.line, its_group)))
    return [(score, find) for _, score, find in sorted(out, key=lambda x: (-x[1], x[0]))]


def best(ranked, count, only=None, without=()):
    """The best passage of each of the best pages"""
    told, out = set(without), []
    for _, find in ranked:
        if len(out) == count:
            break
        if find.page not in told and only in (None, find.group):
            told.add(find.page)
            out.append(find)
    return out


def answer(ranked):
    """(the pages to read first, {group: the next ones})"""
    first = best(ranked, FIRST)
    used = [f.page for f in first]
    return first, {g: best(ranked, EACH, g, used) for g in GROUPS}


def glimpse(words, hits, room=24, before=6):
    """The piece of a passage that holds most of what was asked for. `hits`: one yes or no for each word"""
    if len(words) <= room:
        return ' '.join(words)
    at = max(range(len(words)), key=lambda i: (sum(hits[i:i + room - before]), -i))
    start = max(0, min(at - before, len(words) - room)) if any(hits) else 0
    return ('... ' if start else '') + ' '.join(words[start:start + room]) + (' ...' if start + room < len(words) else '')

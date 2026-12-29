"""The production's own words (docs/formats/words.md): its things with their other names, and the signs of trouble. Pure."""
from typing import NamedTuple

from greenlight.core import search

MOST_THINGS, MOST_SIGNS = 3, 2


class Thing(NamedTuple):
    name: str
    names: tuple        # its own name first, then what it is also called
    see: tuple          # other things
    first: tuple        # pages to open, the best first


class Sign(NamedTuple):
    seen: str
    cause: str
    first: tuple


def parse(text):
    """(things, signs) out of the two tables"""
    things, signs, table = [], [], ''
    for line in text.split('\n'):
        if line.startswith('## '):
            table = line[3:].strip()
        if not line.startswith('|') or set(line) <= set('|-: '):
            continue
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if cells[0] in ('thing', 'what you see'):
            continue
        if table == 'Things' and len(cells) == 4:
            things.append(Thing(cells[0], (cells[0], *listed(cells[1])), listed(cells[2]), listed(cells[3])))
        if table == 'Signs' and len(cells) == 3:
            signs.append(Sign(cells[0], cells[1], listed(cells[2])))
    return things, signs


def listed(cell):
    return tuple(x.strip(' `') for x in cell.split(',') if x.strip(' `'))


def named(need, things):
    """The things whose name or other name stands in the need: the longest name first, then the earliest"""
    said, found = search.every(need), []
    for k, thing in enumerate(things):
        hits = [(-len(name), said.index(name[0]), also) for also, name in enumerate(map(search.every, thing.names)) if name and stands_in(name, said)]
        if hits:
            length, at, also = min(hits)
            found.append((length, also > 0, at, k))
    return [things[k] for *_, k in sorted(found)][:MOST_THINGS]


def stands_in(name, said):
    return any(said[at:at + len(name)] == name for at in range(len(said)))


def signs_of(need, signs, least=.25):
    """The signs that say what the need says: two words in common at least, and a quarter of all its words"""
    texts, said = [search.bare(s.seen) for s in signs], set(search.bare(need))
    scores = search.scores(dict.fromkeys(said, 1), *search.places_of(texts))
    best = max(scores.values(), default=0)
    common = {k: len(said & set(texts[k])) for k in scores}
    good = [k for k, score in scores.items() if common[k] >= 2 and common[k] >= least * len(said) and score >= .75 * best]
    return [signs[k] for k in sorted(good, key=lambda k: -scores[k])][:MOST_SIGNS]

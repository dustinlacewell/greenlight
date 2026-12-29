"""Bare words, and how well a text answers a need (BM25). Pure."""
import math
import re
from functools import lru_cache

COMMON = frozenset('''a an the and or but if then than so as of in on at by for from to into onto with without over under out up down off
is are was were be been being am do does did done has have had having
i me my we us our ours you your he she it its they them their this that these those there here
what which who whom whose when where why how not no nor yes can could may might must shall should will would
about also any all both each few more most much many some such only just very too own same other another again once now one two
get gets got make makes made like want need needs know see look looks looking
it's don't doesn't isn't didn't can't won't i'm we're that's let lets say says said thing things way ways something anything nothing'''.split())
ENDINGS = ('ings', 'ing', 'edly', 'ed', 'es', 's', 'ly')


@lru_cache(200_000)
def stem(word):
    """moving, moves, moved: one word"""
    if len(word) < 4:
        return word
    word = word.removesuffix("'s")
    if word.endswith('ies') and len(word) > 4:
        return word[:-3] + 'y'
    for end in ENDINGS:
        if word.endswith(end) and len(word) - len(end) > 2 and not (end == 's' and word[-2] in 'su'):
            word = word[:-len(end)]
            break
    if len(word) > 3 and word[-1] == word[-2] and word[-1] not in 'lsz':
        word = word[:-1]
    return word[:-1] if len(word) > 3 and word[-1] == 'e' else word


def split(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)?|\d+", text.lower())


def bare(text):
    """The words that carry the meaning, without their endings"""
    return [stem(w) for w in split(text) if w not in COMMON]


def every(text):
    """The common words, too: for names of several words"""
    return [stem(w) for w in split(text)]


def scores(asked, places, sizes, mean, k=1.4, b=.6):
    """{text: score}. A rare word counts more than a common one, a short text more than a long one.
    `asked`: {word: weight}. `places`: {word: [(text, how often)]}. `sizes`: words of each text; `mean`: of all of them."""
    out = {}
    for word, weight in asked.items():
        found = places.get(word, ())
        rare = math.log(1 + (len(sizes) - len(found) + .5) / (len(found) + .5))
        for text, often in found:
            out[text] = out.get(text, 0) + weight * rare * often * (k + 1) / (often + k * (1 - b + b * sizes[text] / mean))
    return out


def places_of(texts):
    """`places`, `sizes` and `mean` for `scores`, for texts that are few. Each text is a list of words."""
    places = {}
    for n, words in enumerate(texts):
        for word in set(words):
            places.setdefault(word, []).append((n, words.count(word)))
    sizes = [len(words) for words in texts]
    return places, sizes, sum(sizes) / max(1, len(sizes)) or 1

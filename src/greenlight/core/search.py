"""Finding words again: passages, and a score for each (BM25)."""
import math
import re
from collections import Counter

from greenlight.core.pages import HEAD, one_line


def stem(word):
    return re.sub(r'(ings?|ed|es|s|ly)$', '', word) if len(word) > 4 else word


def words(text):
    return [stem(w) for w in re.findall(r"[a-z][a-z'-]+|\d+", text.lower())]


def passages(text, fewest=7):
    """A page in pieces one can read at a glance: a paragraph or a list item, with the heading it stands under."""
    title = ''
    for block in re.split(r'\n\s*\n|\n(?=#+ |[-*] |\d+\. |\*\*\d\d:\d\d )', HEAD.sub('', text, count=1)):
        if m := re.match(r'#+ (.*)', block.strip()):
            title = m[1]
            block = block.strip()[m.end():]
        if len(block.split()) >= fewest:
            yield title, one_line(block)


def scores(query, texts, k=1.4, b=.6):
    """Rare words count more than common ones, a short passage more than a long one."""
    counts = [Counter(words(t)) for t in texts]
    sizes = [sum(c.values()) for c in counts]
    mean = sum(sizes) / max(1, len(sizes)) or 1
    seen = Counter(w for c in counts for w in c)
    rare = {w: math.log(1 + (len(texts) - seen[w] + .5) / (seen[w] + .5)) for w in set(words(query)) if w in seen}

    def score(c, n):
        return sum(r * c[w] * (k + 1) / (c[w] + k * (1 - b + b * n / mean)) for w, r in rare.items() if w in c)
    return [score(c, n) for c, n in zip(counts, sizes)]

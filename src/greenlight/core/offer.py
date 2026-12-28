"""What of a film still sticks to a page of craft. The page leaves the production only when nothing does."""
import re

LEAKS = [
    ('a mail address', re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+')),
    ('an address of a site', re.compile(r'https?://\S+')),
    ('a path of one computer', re.compile(r'(?<![\w`])[A-Za-z]:[\\/]\S*|/(?:home|Users)/\S+')),
    ('a file of the production', re.compile(r'[\w./-]+\.(?:png|jpe?g|mp4|mov|mkv|webm|wav|flac|exr|npy|npz)\b')),
    ('a long code', re.compile(r'\b[0-9a-f]{12,}\b')),
    ('a day', re.compile(r'\b20\d\d-\d\d-\d\d\b')),
]
QUOTED_WORDS = 4


def leaks(text, names, said):
    """[(line number, what was found, the words)]. names: film, people, areas, pieces, jobs; said: the patron's sentences"""
    out = []
    lower = text.lower()
    for kind, pattern in LEAKS:
        out += [(_line(text, m.start()), kind, m[0]) for m in pattern.finditer(text)]
    for name in names:
        spoken = re.escape(name.lower()).replace(r'\-', r'[-\s]').replace(r'\ ', r'[-\s]')
        out += [(_line(text, m.start()), 'a name of the film', m[0]) for m in re.finditer(rf'(?<!\w){spoken}(?!\w)', text, re.I)]
    flat, places = _flat(lower)
    for sentence in said:
        for piece in _quotes(sentence):
            at = flat.find(piece)
            if at >= 0:
                out.append((_line(text, places[at]), "the patron's words", piece))
    return sorted(set(out))


def _line(text, at):
    return text.count('\n', 0, at) + 1


def _flat(text):
    """Letters and single spaces only, with the place each letter came from: quotes hide behind commas and line ends"""
    out, places, gap = [], [], False
    for i, c in enumerate(text):
        if c.isalnum() or c == "'":
            if gap and out:
                out.append(' ')
                places.append(i)
            out.append(c)
            places.append(i)
            gap = False
        else:
            gap = True
    return ''.join(out), places


def _quotes(sentence):
    """Runs of the patron's words that are long enough to be theirs"""
    for part in re.split(r'[.!?;:\n]+', sentence.lower()):
        flat = _flat(part)[0]
        if len(flat.split()) >= QUOTED_WORDS:
            yield flat


def with_origin(text):
    """In the shared craft a page says that it comes from use, not from whom."""
    return re.sub(r'^from: .*$', 'from: offered by a production', text, count=1, flags=re.M)

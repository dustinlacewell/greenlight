"""Page heads and the text below them (docs/formats/page-heads.md)."""
import re

HEAD = re.compile(r'\A---\n(.*?)\n---\n', re.S)
STATES = ('raw', 'argued', 'signed')


def head(text):
    m = HEAD.match(text)
    if not m:
        return {}
    pairs = (line.partition(':') for line in m[1].split('\n'))
    return {k.strip(): v.strip() for k, _, v in pairs if v.strip()}


def body(text):
    return HEAD.sub('', text, count=1).strip()


def what(text):
    """What a page is about: its `what` line, else its first heading, else its first words."""
    if named := head(text).get('what'):
        return named
    m = re.search(r'^#+ (.+)$', text, re.M)
    return m[1] if m else one_line(body(text))[:90]


def faults(text):
    """Why others cannot use the head of this page."""
    h = head(text)
    if not h:
        return ['has no head']
    out = [f'has no `{k}` line' for k in ('what', 'state', 'basis', 'from') if k not in h]
    if 'state' in h and h['state'].split(',')[0].split()[0].strip(';:') not in STATES:
        out.append('has a state that is none of ' + ', '.join(STATES))
    return out


def top(what, state, basis, origin, title):
    return f'---\nwhat: {what}\nstate: {state}\nbasis: {basis}\nfrom: {origin}\n---\n# {title}\n\n'


def one_line(words):
    return ' '.join(words.split())


def count(text):
    return len(text.split())

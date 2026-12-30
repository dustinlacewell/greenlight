"""The way through an area, and the order of the areas (docs/formats/areas-and-pieces.md)."""
import re
from dataclasses import dataclass

STATES = ('planned', 'concept', 'test', 'shown', 'loved', 'done', 'dropped')
HEADINGS = ['piece', 'name', 'seconds', 'state', 'what happens']


@dataclass
class Piece:
    piece: str
    name: str
    seconds: str
    state: str
    happens: str

    def __str__(self):
        return f'| {self.piece} | {self.name} | {self.seconds} | {self.state} | {self.happens} |'


def pieces(page):
    """The rows of the first table that has the five headings."""
    out, inside = [], False
    for line in page.split('\n'):
        cells = [c.strip() for c in line.strip().strip('|').split('|')] if line.lstrip().startswith('|') else []
        if [c.lower() for c in cells] == HEADINGS:
            inside = True
        elif inside and not cells:
            break
        elif inside and len(cells) == 5 and not set(line) <= set('|-: '):
            out.append(Piece(*cells))
    return out


def with_piece(page, new):
    """The page with one more row at the end of its table. None: it has no table"""
    lines = page.split('\n')
    last = None
    inside = False
    for i, line in enumerate(lines):
        if line.lstrip().startswith('|'):
            cells = [c.strip().lower() for c in line.strip().strip('|').split('|')]
            inside = inside or cells == HEADINGS
            if inside:
                last = i
        elif inside:
            break
    if last is None:
        return None
    return '\n'.join(lines[:last + 1] + [str(new)] + lines[last + 1:])


def areas(the_work):
    """[(area, sentence)] in the order of the film"""
    return re.findall(r'^\d+\. `?([a-z0-9][a-z0-9-]*)`?: (.+)$', the_work, re.M)


def pieces_above(where):
    """`a/b/c` -> a/b, a/b/c: a place below a piece belongs to the piece"""
    parts = where.split('/')
    return ['/'.join(parts[:k]) for k in range(2, len(parts) + 1)]


def plain_name(folder):
    """What a piece is called where no page names it: `02-first-boat` -> `First boat`"""
    words = re.sub(r'[-_]+', ' ', re.sub(r'^[\d-]+(?=[-_ ])', '', folder)).strip() or folder
    return words[:1].upper() + words[1:]

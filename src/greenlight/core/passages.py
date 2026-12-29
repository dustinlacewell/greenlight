"""A page cut into what one can read at a glance: a paragraph, a list item, or one row of a table. Pure."""
import ast
import re
from typing import NamedTuple

from greenlight.core.pages import one_line, what

FAULT = re.compile(r'\b(faults?|wrong|troubles?|symptoms?|traps?|beware|fails?|failed|refused if|cost us|what we learned|learned here|bites?|sick)\b', re.I)
FAULT_TABLE = re.compile(r'^\|\s*(what was seen|sign|you see|trouble|fault|symptom|what you see|it looks|what goes wrong)', re.I)
PATHS = re.compile(r'`?[\w.*-]+(?:/[\w.*-]+)+/?`?')       # a line that is only a path says nothing
LABEL = re.compile(r'(places|program|picture): ')         # the lines of a master for programs
ITEM = re.compile(r'\s*(?:[-*+] |\d+[.)] )|\*\*\d\d:\d\d ')
FEWEST_WORDS = 4


class Passage(NamedTuple):
    line: int
    heading: str
    text: str
    fault: bool     # it tells what goes wrong


class Page(NamedTuple):
    title: str
    what: str
    passages: list


def page(name, text):
    """The first passage is the `what:` line, so that a page is found by what it is. `name` is its path."""
    lines = said(name, text).split('\n')
    start = below_the_head(lines)
    about = what(text) if start and re.search(r'^what:', '\n'.join(lines[:start]), re.M) else ''
    title, heading = '', ''
    in_faults, in_table = False, None       # in_table: None outside a table, True in one of faults
    all_faults = bool(FAULT.search(name.rsplit('/', 1)[-1].replace('-', ' ')))
    out = []
    for line, kind, words in blocks(lines, start):
        if kind == 'heading':
            title, heading, in_faults, in_table = title or words, words, bool(FAULT.search(words)), None
            continue
        if kind == 'row':
            if set(words) <= set('|-: '):
                continue
            if in_table is None:            # the row with the names of the columns
                in_table = bool(FAULT_TABLE.match(words))
                continue
            words = ' | '.join(cell.strip() for cell in words.strip('|').split('|') if cell.strip())
        else:
            in_table = None
        if not LABEL.match(words) and len(PATHS.sub('', words).split()) >= FEWEST_WORDS:
            out.append(Passage(line, heading, words, in_faults or all_faults or bool(in_table)))
    return Page(title, about, ([Passage(1, title, about, False)] if about else []) + out)


def said(name, text):
    """What a program says of itself; a page as it is"""
    if not name.endswith('.py'):
        return text
    try:
        return ast.get_docstring(ast.parse(text), clean=False) or ''
    except (SyntaxError, ValueError):
        return ''


def below_the_head(lines):
    """How many lines the head between two --- takes"""
    if lines[0].strip() != '---':
        return 0
    return next((i + 1 for i, line in enumerate(lines[1:60], 1) if line.strip() == '---'), 0)


def blocks(lines, start):
    """(line, kind, words); kind is heading, row or text. Code between ``` stays in one block."""
    held, first, code = [], 0, False

    def whole():
        nonlocal held
        if held:
            yield first, 'text', one_line(' '.join(held))
        held = []
    for n, line in enumerate(lines[start:], start + 1):
        bare = line.strip()
        if bare.startswith('```'):
            code = not code
        if not code and (m := re.match(r'#+ +(.*)', line)):
            yield from whole()
            yield n, 'heading', m[1].strip()
        elif not code and bare.startswith('|'):
            yield from whole()
            yield n, 'row', bare
        else:
            if not code and (not bare or ITEM.match(line)):
                yield from whole()
            if bare:
                first = first if held else n
                held.append(bare)
    yield from whole()

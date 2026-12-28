"""The grammar of verdicts and of the sent list (docs/formats/verdicts.md, sent-list.md)."""
import re
from dataclasses import dataclass, field

GRADES = ('loved', 'liked', 'mixed', 'refused')
WORDS = re.compile(r'^- \*\*words:\*\* "(.*)" \(([^;)]*)(?:; ?([^)]*))?\)\s*$', re.M)


@dataclass
class Verdict:
    title: str
    file: str
    words: str
    at: str
    where: str
    grade: str
    about: list = field(default_factory=list)
    came_of_it: str = ''
    pictures: str = ''     # what they drew on or sent with it, as `{marked PATH} {picture PATH}`


@dataclass
class Sent:
    at: str
    file: str
    mark: str
    note: str


def render(v):
    said = v.words.replace('"', "'")
    return (f'## {v.title}\n'
            f'- **the work:** `{v.file}`\n'
            f'- **words:** "{said}" ({v.at}; {v.where})\n'
            + (f'- **pictures:** {v.pictures}\n' if v.pictures else '') +
            f'- **verdict:** {v.grade}\n'
            f'- **about:** {", ".join(v.about)}\n')


def put_on_top(page, entry):
    """The newest entry stands on top, below the title."""
    parts = re.split(r'(?=^## )', page, maxsplit=1, flags=re.M)
    rest = parts[1] if len(parts) > 1 else ''
    return parts[0].rstrip('\n') + '\n\n' + entry.rstrip('\n') + '\n' + ('\n' + rest if rest else '')


def blocks(page):
    return re.split(r'^(?=## )', page, flags=re.M)[1:]


def _line(block, name):
    m = re.search(rf'^- \*\*{name}:\*\* ?(.*)$', block, re.M)
    return m[1].strip() if m else ''


def parse(block):
    """One entry, or None when it is not one."""
    said = WORDS.search(block)
    file = re.search(r'`([^`]+)`', _line(block, 'the work'))
    if not file:
        return None
    return Verdict(title=block.split('\n', 1)[0][3:].strip(), file=file[1],
                   words=said[1] if said else '', at=said[2].strip() if said else '',
                   where=(said[3] or '').strip() if said else '',
                   grade=(_line(block, 'verdict').split() or [''])[0].strip('.,;'),
                   about=[d.strip() for d in _line(block, 'about').split(',') if d.strip()],
                   came_of_it=_line(block, 'what came of it'), pictures=_line(block, 'pictures'))


def verdicts(page):
    return [v for v in map(parse, blocks(page)) if v]


def with_answer(page, block, answer, at):
    """The same page, with what came of this entry written into it."""
    new = block.rstrip('\n') + f'\n- **what came of it:** {answer} ({at})\n'
    return page.replace(block.rstrip('\n') + '\n', new, 1)


def sent(page):
    """Lines of the sent list, newest first."""
    out = []
    for line in page.split('\n'):
        cells = line.split(' | ', 3)
        if line.startswith('- ') and len(cells) >= 3:
            out.append(Sent(cells[0][2:].strip(), cells[1].strip(' `'), cells[2].strip(), cells[3] if len(cells) > 3 else ''))
    return out


def sent_line(at, file, mark, note):
    return f'- {at} | `{file}` | {mark} | {note}\n'


def piece_of(file, output):
    """AREA/PIECE, AREA or `film`: it follows from where the file lies."""
    inside = file[len(output) + 1:].split('/') if file.startswith(output + '/') else []
    if len(inside) >= 3:
        return f'{inside[0]}/{inside[1]}'
    return inside[0] if len(inside) == 2 else 'film'


def lies_in(file, output, where):
    """Does this file belong to an area, a piece, or a folder below a piece?"""
    return file.startswith(f'{output}/{where}/') or piece_of(file, output) == where


def option(note):
    """`Option 2: Fog. ...` -> 2"""
    m = re.match(r'Option (\d+):', note)
    return int(m[1]) if m else None


def waiting(shown, judged, hearts, answered):
    """What still waits for the patron: no verdict, no heart, not in a choice that was answered.
    judged: files; hearts: marks; answered: [(piece, day)] of choices they picked from"""
    return [s for s in shown if s.file not in judged and s.mark not in hearts and s.file not in answered]

"""The parts of what `greenlight begin` hands to a maker. Each gives lines of text."""
from greenlight.core import lookbacks, notes, pages, verdicts, way
from greenlight.core.signs import sign
from greenlight.disk import read

WHOLE_PAGES = 3000    # words of the vision handed over whole; the rest by its first line
LISTS = ('wants.md', 'notes.md', 'questions.md')


def section(title, text):
    return ['', f'===== {title} =====', text.strip()] if text and text.strip() else []


def vision(production, job, where, _):
    found = [p for p in production.vision.glob('*.md') if p.name not in LISTS]
    found.sort(key=lambda p: (p.name != 'the-work.md', p.name))
    left, short = WHOLE_PAGES, []
    yield f'{production.name}: you are the maker of `{job}`. Read this whole before you do anything.'
    for page in found:
        text = pages.body(read(page))
        left -= pages.count(text)
        if left > 0 or page.name == 'the-work.md':
            yield from section(f'THE VISION: {page.stem}', text)
        else:
            short.append(f'- {production.shown(page)}: {production.what(page)}')
    yield from section('MORE PAGES OF THE VISION', '\n'.join(short))


def place(production, _, where, __):
    if where == '-':
        return
    area = where.split('/')[0]
    yield from section(f'THE WAY THROUGH {area}', pages.body(read(production.way(area))))
    yield from section('WHAT IS WON HERE AND MUST STAY', pages.body(read(production.won(area))))


def idea(production, _, where, __):
    if where == '-':
        return
    for piece in way.pieces_above(where):
        yield from section(f'THE PIECE {piece}', pages.body(read(production.idea(piece))))
    if production.talk(where).exists():
        yield f'\nThe talk about it: greenlight room {where} read'


def patron_said(production, _, where, __):
    if where == '-':
        return
    area = where.split('/')[0]
    output = production.settings['paths']['output']
    said = verdicts.verdicts(read(production.verdict_page(area)))
    here = [v for v in said if where in (area, verdicts.piece_of(v.file, output))]
    lines = [f'- {v.grade}: "{v.words}" ({v.at}, {v.file})' + (f'\n  shown with it: {v.pictures}' if v.pictures else '') + (f'\n  what came of it: {v.came_of_it}' if v.came_of_it else '') for v in here[:12]]
    yield from section(f'WHAT {production.patron.upper()} SAID HERE, NEWEST FIRST', '\n'.join(lines))
    wrote = [n for n in notes.notes(read(production.notes)) if n.about in ('film', area, where)][::-1]
    lines = [f'- {n.at}, {n.about}: {n.words}' + (f'\n  answered: {n.answer}' if n.answer else '') for n in wrote[:12]]
    yield from section(f'NOTES OF {production.patron.upper()}, NEWEST FIRST (open every picture that is named)', '\n'.join(lines))


def departments(production, _, __, names):
    for name in names:
        yield from section(f'YOUR DEPARTMENT: {name}', pages.body(read(production.department_card(name))))
        for kind, call in (('handbook', 'Pages to open when you need them'), ('checks', 'Checks before you hand in')):
            by_folder = {}
            for page in production.craft_pages(name, kind).values():
                by_folder.setdefault(production.shown(page.parent), []).append(f'- {page.name}: {production.what(page)}')
            for folder, listed in by_folder.items():
                yield f'\n{call}, in {folder}/'
                yield from listed
        yield from section(f'THE JOURNAL OF {name}', pages.body(read(production.journal(name))))


def lessons(production, _, __, names):
    listed = []
    for page in sorted(production.look_backs.glob('*.md'), key=lambda p: -p.stat().st_mtime):
        for line in lookbacks.open_lines(read(page), names):
            listed.append(f'- {sign(line)}  {line[6:]}  (asked by {page.stem})')
    if listed:
        yield from section('OTHERS ASK THIS OF YOUR DEPARTMENT', '\n'.join(listed[:10]))
        yield 'Answer what you deal with: greenlight answer SIGN "changed: FILE"  (or "refused: why", "waits: on whom", "let go: why")'


def own_words(production, job, where, _):
    yield from section('BEFORE YOU HAND IN', f'''1. Say what YOU want from this, that nobody ordered: greenlight want {job} "I want ..."
2. Look for what we have already: greenlight find WORDS
3. Speak with the others: greenlight room {where if where != "-" else "AREA/PIECE"} say {job} "..."
4. Change one page, check or tool so that the next maker starts further on. Your own layer is {production.shown(production.departments)}/DEPARTMENT/.
5. Write down what you learned: greenlight look-back {job}
6. Rewrite the journal of your department where it is no longer true.''')

"""The parts of what `greenlight begin` hands to a maker. Each gives lines of text."""
from greenlight.commands._masters import standing_in
from greenlight.commands._said import notes_on, shown_on, verdicts_on
from greenlight.core import lookbacks, pages, way
from greenlight.core.signs import sign
from greenlight.disk import read

MOST_SAID = 12        # lines of the patron's words of one kind
WHOLE_PAGES = 3000    # words of the vision handed over whole; the rest by its first line
LISTS = ('wants.md', 'notes.md', 'questions.md')


def section(title, text):
    return ['', f'===== {title} =====', text.strip()] if text and text.strip() else []


def vision(production, job, where, _):
    yield f'{production.name}: you are the maker of `{job}`. Read this whole before you do anything.'
    whole, short = whole_or_short(production)
    for page in whole:
        yield from section(f'THE VISION: {page.stem}', pages.body(read(page)))
    yield from section('MORE PAGES OF THE VISION', '\n'.join(f'- {production.shown(p)}: {production.what(p)}' for p in short))


def whole_or_short(production):
    """The work first. Then the pages that greenlight.json names in `read_whole`, in that order; without it, as many as fit."""
    there = sorted((p for p in production.vision.glob('*.md') if p.name not in LISTS), key=lambda p: (p.name != 'the-work.md', p.name))
    named = production.settings['read_whole']
    if named:
        whole = [p for p in there if p.name == 'the-work.md'] + [p for name in named for p in there if p.name == name]
        return whole, [p for p in there if p not in whole]
    left, whole, short = WHOLE_PAGES, [], []
    for page in there:
        left -= pages.count(pages.body(read(page)))
        (whole if left > 0 or page.name == 'the-work.md' else short).append(page)
    return whole, short


def house(production, *_):
    """What every maker of this production must keep to, whatever the job"""
    page = production.craft_pages('production', 'handbook').get('house-rules.md')
    yield from section('THE RULES OF THIS HOUSE', pages.body(read(page)) if page else '')


def place(production, _, where, __):
    if where == '-':
        return
    area = where.split('/')[0]
    yield from section(f'THE WAY THROUGH {area}', pages.body(read(production.way(area))))
    yield from section('WHAT IS WON HERE AND MUST STAY', pages.body(read(production.won(area))))



def masters(production, _, where, __):
    found = [] if where == '-' else standing_in(production, where)
    if found:
        yield from section('WHAT STANDS ALREADY', '''One version of each thing. Begin from its program and make that one better; never build a second beside it.
Before your piece leaves the house, somebody who was told nothing looks for every line under "Must be there". Something may be left out on purpose, if you say why: greenlight help masters''')
        for m in found:
            yield from section(f'THE MASTER {m.name}', pages.body(m.text))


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
    area, who = where.split('/')[0], production.patron.upper()
    here = verdicts_on(production, where)
    yield from section(f'WHAT {who} SAID HERE, NEWEST FIRST', '\n'.join(here[:MOST_SAID]))
    around = [line for line in verdicts_on(production, area) if line not in here]
    yield from section(f'WHAT THEY SAID ELSEWHERE IN {area}', '\n'.join(around[:max(3, MOST_SAID - len(here))]))
    yield from section(f'NOTES OF {who}, NEWEST FIRST (open every picture that is named)', '\n'.join(notes_on(production, where)[:MOST_SAID]))
    yield from section('SHOWN BEFORE YOU, AND NO WORD YET', '\n'.join(shown_on(production, where)[:MOST_SAID]))
    yield f'\nAll of it, with the hearts: greenlight heard {where}'


def departments(production, _, __, names):
    for name in names:
        yield from section(f'YOUR DEPARTMENT: {name}', pages.body(read(production.department_card(name))))
        yield from section(f'{name} IN THIS FILM', pages.body(read(production.in_this_film / f'{name}.md')))
        for kind, call in (('handbook', 'Pages to open when you need them'), ('checks', 'Checks before you hand in')):
            by_folder = {}
            for page in production.craft_pages(name, kind).values():
                by_folder.setdefault(production.shown(page.parent), []).append(f'- {page.name}: {production.what(page)}')
            for folder, listed in by_folder.items():
                yield f'\n{call}, in {folder}/'
                yield from listed
        yield from more_of(production, name)
        yield from section(f'THE JOURNAL OF {name}', pages.body(read(production.journal(name))))


KNOWN = ('department.md', 'journal.md', 'handbook', 'checks', 'open')


def more_of(production, name):
    """What a department keeps beside its handbook and checks: single pages by name, folders by their size"""
    home = production.departments / name
    for page in sorted(home.glob('*.md')):
        if page.name not in KNOWN:
            yield f'- {production.shown(page)}: {production.what(page)}'
    for folder in sorted(p for p in home.glob('*') if p.is_dir() and p.name not in KNOWN and not p.name.startswith(('_', '.'))):
        if many := sum(1 for _ in folder.rglob('*.md')):
            yield f'- {production.shown(folder)}/: {many} pages. greenlight find WORDS --more craft'


def lessons(production, _, __, names):
    listed = []
    for page in sorted(production.look_backs.glob('*.md'), key=lambda p: -p.stat().st_mtime):
        for line in lookbacks.open_lines(read(page), names):
            listed.append(f'- {sign(line)}  {line[6:]}  (asked by {page.stem})')
    if listed:
        yield from section('OTHERS ASK THIS OF YOUR DEPARTMENT', '\n'.join(listed[:10]))
        yield 'Answer what you deal with: greenlight answer SIGN "changed: FILE"  (or "refused: why", "waits: on whom", "let go: why")'


def news(production, job, where, _):
    if where == '-':
        return
    yield from section('THE BOARD OF YOUR SHOT', f'''What the others post reaches you between two steps; you never ask for news. News may change what was ordered: fit your work to it, or answer why not.
Show what is different now: greenlight feed post {where} {job} test FILE "one whole sentence" --touches DEPARTMENT --asks "what you want of them"
Nothing useful to do now? Never make work for yourself: greenlight feed sleep {job} {where} "what you wait for", and end your turn. A call by @name or a new film wakes you.''')


def own_words(production, job, where, _):
    yield from section('BEFORE YOU BEGIN', '''Look for what we have already: greenlight find WORDS . Say what you make, or what looks wrong, as you would say it to a friend. Ask in two or three wordings, and again whenever something looks wrong. If nothing fits, say so in the room: that is a gap.
Is this KIND of thing new to us? Then look first how others have made it: papers, manuals, makers who talk about their work. Bring back causes and recipes with their sources, never code or pictures. No word about this film or its people goes into a search.
Before a render that costs much: one still, and one stranger who says what they see. greenlight first-sight STILL''')
    yield from section('BEFORE YOU HAND IN', f'''1. Say what YOU want from this, that nobody ordered: greenlight want {job} "I want ..."
2. Look again for what we have: greenlight find WORDS
3. Speak with the others: greenlight room {where if where != "-" else "AREA/PIECE"} say {job} "..."
   Show them what you make while it is still rough: greenlight feed post {where if where != "-" else "AREA/PIECE"} {job} test FILE "one sentence on what is different now"
   Put GREENLIGHT_ME={job} into the first line of each shell. Then greenlight shows you beneath every answer what the others said to you.
4. Change one page, check or tool so that the next maker starts further on. Your own layer is {production.shown(production.departments)}/DEPARTMENT/. What holds only for this film goes into {production.shown(production.in_this_film)}/DEPARTMENT.md.
5. Lay down what you won, every new look, trick or tool, where the next maker can call it: greenlight new stock KIND/NAME "what it is", or the master of the thing.
6. Write down what you learned: greenlight look-back {job}
7. Rewrite the journal of your department where it is no longer true.
8. Hand in the piece: greenlight hand-in {job} FILE. It says no while one of these is missing.''')

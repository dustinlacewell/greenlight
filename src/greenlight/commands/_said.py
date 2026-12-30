"""What the patron said of a place, wherever the page lies on which it was written down. Lines of text, newest first."""
from greenlight.commands._waiting import all_verdicts, hearts
from greenlight.core import notes, verdicts
from greenlight.disk import read


def belongs(production, file, where):
    return verdicts.lies_in(file, production.settings['paths']['output'], where)


def verdicts_on(production, where):
    """A file says itself where it belongs. One that lies outside the output belongs to the area of its page."""
    outside = lambda page, v: page.stem == where and not v.file.startswith(production.settings['paths']['output'] + '/')
    found = [v for page, v in all_verdicts(production) if belongs(production, v.file, where) or outside(page, v)]
    return [verdict(v) for v in sorted(found, key=lambda v: v.at, reverse=True)]


def verdict(v):
    more = (f'\n  shown with it: {v.pictures}' if v.pictures else '') + (f'\n  what came of it: {v.came_of_it}' if v.came_of_it else '')
    return f'- {v.grade}: "{v.words}" ({v.at}, {v.work})' + more


def notes_on(production, where):
    """A note names the area, the piece or the film; a piece may be named without its area."""
    names = {'film', where, *where.split('/')}
    return [f'- {n.at}, {n.about}: {n.words}' + (f'\n  answered: {n.answer}' if n.answer else '')
            for n in notes.notes(read(production.notes))[::-1] if n.about in names]


def hearts_on(production, where):
    return [h for h in reversed(hearts(production)) if belongs(production, h['file'], where)]


def shown_on(production, where):
    said = {v.file for _, v in all_verdicts(production)}
    return [f'- {s.at}, {s.file}: {s.note}' for s in verdicts.sent(read(production.sent)) if s.file not in said and belongs(production, s.file, where)]

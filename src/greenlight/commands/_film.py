"""The shots of this film, from the pages that name them: a timeline.json, or else the pieces of the areas."""
from greenlight.core import shots as film, way
from greenlight.disk import read


def shots(production):
    if production.timeline.is_file():
        return film.of_timeline(read(production.timeline))
    return [_shot(production, area, piece, name) for area in _areas(production) for piece, name in _pieces(production, area)]


def _areas(production):
    """The folders of the areas, in the order of the film; those it does not name come after."""
    there = sorted(p.name for p in production.areas.glob('*') if p.is_dir())
    named = [a for a, _ in way.areas(read(production.the_work)) if a in there]
    return named + [a for a in there if a not in named]


def _pieces(production, area):
    """(folder, name) of the way through, and of each folder it does not name yet that holds work"""
    listed = {p.piece: p.name for p in way.pieces(read(production.way(area)))}
    more = sorted(p.name for p in (production.areas / area).glob('*')
                  if p.name not in listed and ((p / 'idea.md').is_file() or (p / 'room').is_dir()))
    return [*listed.items(), *((name, '') for name in more)]


def _shot(production, area, piece, name):
    places = [production.shown(folder / area / piece) for folder in (production.areas, production.output)]
    return film.Shot(f'{area}/{piece}', name or way.plain_name(piece), places)

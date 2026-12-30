"""The shots of a film, and which of them a file or a line of writing is about. The site's twin is server/model/link.ts."""
import json
import re
from dataclasses import dataclass, field


@dataclass
class Shot:
    id: str
    name: str
    where: list = field(default_factory=list)     # its places, and those of the pieces inside it
    pick: str = ''


def of_timeline(text):
    """The shots of a timeline.json, in its order. What is broken is passed over; the site says so on its page."""
    try:
        film = json.loads(text.lstrip('\ufeff'))
    except ValueError:
        return []
    scenes = [c for s in _objects(film, 'sections') if _word(s, 'id') for c in _objects(s, 'scenes') if _word(c, 'id')]
    return [_shot(x) for c in scenes for x in _objects(c, 'shots') if _word(x, 'id')]


def _objects(value, key):
    found = value.get(key) if isinstance(value, dict) else None
    return [x for x in found if isinstance(x, dict)] if isinstance(found, list) else []


def _word(value, key):
    found = value.get(key)
    return found if isinstance(found, str) else ''


def _words(value):
    return [x for x in value if isinstance(x, str)] if isinstance(value, list) else []


def _places(value):
    where = value.get('where')
    return [where] if isinstance(where, str) else _words(where)


def _shot(s):
    inside = [p for piece in _objects(s, 'pieces') if _word(piece, 'name') for p in _places(piece)]
    return Shot(s['id'], _word(s, 'name') or s['id'], _words(s.get('where')) + inside, _word(s, 'pick'))


def under(path, place):
    """Does the file lie at this place: a folder, a file, or a name with `*` in it?"""
    place = place.rstrip('/')
    if '*' not in place:
        return path == place or path.startswith(place + '/')
    return bool(re.match(re.escape(place).replace(r'\*', '[^/]*') + r'(/.*)?$', path, re.I))


def _named(shot, text):
    flags = re.ASCII if shot.name == shot.name.upper() else re.ASCII | re.I
    by_name = len(shot.name) >= 4 and re.search(rf'\b{re.escape(shot.name)}\b', text, flags)
    by_id = '-' in shot.id and re.search(rf'(^|[^\w-]){re.escape(shot.id)}($|[^\w-])', text, re.ASCII)
    return bool(by_name or by_id) or any('/' in w and re.sub(r'\*.*$', '', w) in text for w in shot.where)


def matches(shot, file='', text=''):
    if file and (file == shot.pick or any(under(file, w) for w in shot.where)):
        return True
    return bool(text) and _named(shot, text)


def first(shots, file='', text=''):
    """The id of the first shot this is about, or ''."""
    return next((s.id for s in shots if matches(s, file, text)), '')

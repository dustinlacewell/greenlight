"""A kit: parts for film making that somebody hands to another production (docs/formats/kits.md). Pure."""
import json
import re
from fnmatch import fnmatchcase
from typing import NamedTuple

HOMES = ('stock/', 'departments/')      # where a place in a production begins
LISTS = 'kits'      # the folder in the stock that remembers what each kit laid down
NAME = re.compile(r'[a-z0-9][a-z0-9-]*')
CACHES = ('__pycache__', 'node_modules', 'thumbs.db', 'desktop.ini', '*.pyc', '*.half', '*.lock')
NOT_IN_NAMES = re.compile(r'[\\:*?"<>|]')
DEVICES = re.compile(r'(con|prn|aux|nul|com\d|lpt\d)(\..*)?', re.I)      # Windows takes these for machines, whatever follows the dot


class Kit(NamedTuple):
    name: str
    what: str
    version: str
    stock: tuple        # files and folders of the kit
    departments: tuple  # (department, page of the kit)
    leave: tuple        # `not`: what of them stays behind
    next: str


def parse(text):
    """The kit that kit.json describes. ValueError says what is wrong with it."""
    try:
        given = json.loads(text)
    except ValueError as error:
        raise ValueError(f'is not valid JSON: {error}') from None
    if not isinstance(given, dict):
        raise ValueError('must hold one group: {"name": ..., "stock": [...]}')
    name, departments = given.get('name'), given.get('departments') or {}
    if not isinstance(name, str) or not NAME.fullmatch(name) or unfit(name):
        raise ValueError('needs a `name` of small letters, digits and dashes. Every later version keeps it.')
    if not isinstance(departments, dict):
        raise ValueError('`departments` must be a group: {"camera": ["guides/camera.md"]}')
    kit = Kit(name, line(given.get('what')), line(given.get('version')), paths(given, 'stock'),
              tuple((d, page) for d in departments for page in paths(departments, d)), listed(given, 'not'), line(given.get('next')))
    if not kit.stock and not kit.departments:
        raise ValueError('names nothing under `stock` or `departments`')
    if any(path.split('/')[0].lower() == LISTS for path in kit.stock):
        raise ValueError(f'names `{LISTS}` under `stock`, and there the production keeps its lists of all kits')
    for department, page in kit.departments:
        if not NAME.fullmatch(department):
            raise ValueError(f'`{department}` is no name of a department')
        if not page.endswith('.md'):
            raise ValueError(f'gives {page} to {department}, and a handbook holds only pages that end with .md')
    return kit


def listed(group, key):
    found = group.get(key) or []
    if not isinstance(found, list) or not all(isinstance(x, str) and x for x in found):
        raise ValueError(f'`{key}` must be a list of names: ["...", "..."]')
    return tuple(found)


def paths(group, key):
    """The paths under a key, without a slash at the end, each fit to be used"""
    found = tuple(p[:-1] if p.endswith('/') else p for p in listed(group, key))
    for path in found:
        if fault := unfit(path):
            raise ValueError(f'names `{shown(path)}` under `{key}`, and that {fault}')
    return found


def unfit(path):
    """Why a path of a kit cannot be used, on whatever system; '' when it can"""
    parts = path.split('/')
    if path.startswith('/') or '..' in parts or re.match(r'[A-Za-z]:', path):
        return 'leads out of the kit'
    if NOT_IN_NAMES.search(path) or not path.isprintable():
        return 'has a sign in it that not every system allows in a name; folders are parted by /'
    if any(p.startswith('.') or not p or p[-1] in '. ' or DEVICES.fullmatch(p) for p in parts):
        return 'has a part that is no name for a file or folder everywhere'
    return ''


def stays_behind(path, leave=()):
    """Caches and hidden files never go along, nor what the kit names under `not`: a path, a folder, or a sign like *.png"""
    names = path.split('/')
    if any(n.startswith('.') or any(fnmatchcase(n.lower(), c) for c in CACHES) for n in names):
        return True
    return any(fnmatchcase(path, p) or path.startswith(p.rstrip('/') + '/') or '/' not in p and any(fnmatchcase(n, p) for n in names) for p in leave)


def step(new, here, laid):
    """What happens to one file. Marks: of the kit's file, of the one that lies there (None: nothing), of the one we once laid down."""
    if here is None:
        return 'new'
    if here == new:
        return 'same'
    if here == laid:
        return 'changed'
    return 'kept' if laid == new else 'left'        # kept: the production changed it, and the kit has nothing newer


def line(words):
    """What a kit says of itself, on one line and without signs that steer a window"""
    return shown(' '.join(str(words if words is not None else '').split()))


def shown(words):
    return ''.join(c if c.isprintable() else '?' for c in words)

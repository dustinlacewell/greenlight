"""What a kit does to a production: one step for each file, and the list of what was laid down."""
import json
import os
from typing import NamedTuple

from greenlight.core import kits
from greenlight.disk import Refusal, copy, mark_of_words, read, write

COMES = ('new', 'changed')
LIES_THERE = (*COMES, 'same')       # as the kit has it


class Step(NamedTuple):
    does: str           # new, changed, same, kept (all of core/kits.py) or left
    place: str          # `stock/...` or `departments/...`
    source: object
    target: object
    mark: str
    why: str = ''


# ---- what happens to each file
def step(production, place, source, laid):
    target, new = target_of(production, place), mark_of_words(source)
    here, why = lying_there(target, home_of(production, place)), ''
    does = kits.step(new, here, laid)
    if does == 'left':
        why = 'you have changed it' if laid else 'something of yours has this name'
    elif does == 'new' and (why := no_home(production, place)):
        does = 'left'
    return Step(does, place, source, target, new, why)


def home_of(production, place):
    return dict(stock=production.stock, departments=production.departments)[place.split('/')[0]]


def target_of(production, place):
    return home_of(production, place) / place.split('/', 1)[1]


def lying_there(target, home):
    """The mark of the file that lies there; None: the place is free; '': something that is no file of its own"""
    way = [p for p in (target, *target.parents) if p.is_relative_to(home) and p != home]
    if not os.path.realpath(target).startswith(os.path.join(os.path.realpath(home), '')):
        raise Refusal(f'{target} leads out of {home} through a link.')
    if any(os.path.lexists(p) and not p.is_dir() for p in way[1:]):
        return ''
    if not os.path.lexists(target):
        return None
    return mark_of_words(target) if target.is_file() and not target.is_symlink() else ''


def no_home(production, place):
    """Why a free place is no place for this file"""
    if place.startswith('stock/'):
        return ''
    _, department, _, name = place.split('/')
    if department not in production.department_names():
        return f'there is no department {department} here. Lay it down, then call this again: greenlight new department {department} "its question"'
    if name in production.craft_pages(department, 'handbook'):
        return 'the shared craft has a page of this name, and nobody would be handed that one any more'
    return ''


def laid_down(s):
    if s.does in COMES:
        copy(s.source, s.target)
    return s


# ---- what is remembered
def remembered(page):
    text = read(page)
    try:
        found = json.loads(text) if text else {}
        places = dict(found.get('files') or {})
        if any(kits.unfit(place) or not place.startswith(kits.HOMES) for place in places):
            raise ValueError
        return {'version': kits.line(found.get('version')), 'files': places}
    except (ValueError, AttributeError, TypeError):
        raise Refusal(f'{page} cannot be read, so nobody knows which files came from this kit. Mend it, or delete it: then every file that differs is left alone.') from None


def remember(production, page, kit, steps, before, gone):
    """Of a file that was left alone the old mark stays; of one that came or was there already, the mark of the kit's"""
    laid = {place: before[place] for place in gone}
    for s in steps:
        if s.does in LIES_THERE:
            laid[s.place] = s.mark
        elif s.place in before:
            laid[s.place] = before[s.place]
    write(page, json.dumps({'name': kit.name, 'version': kit.version, 'at': production.now(), 'files': dict(sorted(laid.items()))}, indent=1, ensure_ascii=False) + '\n')

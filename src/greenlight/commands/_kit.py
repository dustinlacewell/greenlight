"""A kit as it lies on the disk: which of its files go along, and to which place in a production."""
import os
from pathlib import Path

from greenlight.core import kits
from greenlight.disk import Refusal, read

PAGE = 'kit.json'


def opened(folder):
    folder = Path(folder)
    if not folder.is_dir():
        raise Refusal(f'{folder}: no such folder. A kit is a folder; unpack it first if it came as one file.')
    text = read(folder / PAGE)
    if not text:
        raise Refusal(f'{folder} has no {PAGE}, so it is no kit. What stands in one: docs/formats/kits.md')
    try:
        return kits.parse(text)
    except ValueError as error:
        raise Refusal(f'{PAGE} {error}') from None


def files(folder, kit):
    """{place: file of the kit}. A place is `stock/PATH` or `departments/NAME/handbook/PAGE.md`, wherever the production keeps those two."""
    top, found = Path(os.path.realpath(folder)), {}
    for named in kit.stock:
        for path in below(top, named, kit.leave):
            put(found, f'stock/{path}', top / path)
    for department, named in kit.departments:
        for path in below(top, named, kit.leave):
            put(found, f'departments/{department}/handbook/{path.split("/")[-1]}', top / path)
    return dict(sorted(found.values()))


def put(found, place, source):
    """Small and large letters are the same place on some systems"""
    if found.setdefault(place.lower(), (place, source)) != (place, source):
        raise Refusal(f'{PAGE} sends two files to {place}.')


def below(top, path, leave):
    """The files at this path of the kit, as paths from its top"""
    if kits.stays_behind(path, leave):
        return
    full = top / path
    if not os.path.lexists(full):
        raise Refusal(f'{PAGE} names {path}, and it is not in the kit.')
    if fault := kits.unfit(path):
        raise Refusal(f'The kit holds `{kits.shown(path)}`, and that {fault}.')
    if os.path.normcase(os.path.realpath(full)) != os.path.normcase(full):
        raise Refusal(f'{path} is a link. A kit holds its files itself: put a true copy there.')
    if full.is_dir():
        for name in sorted(os.listdir(full)):
            yield from below(top, f'{path}/{name}', leave)
    elif full.is_file():
        yield path

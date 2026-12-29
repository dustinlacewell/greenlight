"""The masters of a production, and what a looker saw of them in one piece."""
import json

from greenlight.core import masters
from greenlight.disk import mark, read, write


def standing(production):
    return [m for p in sorted(production.masters.glob('*.md')) if (m := masters.parse(p.stem, read(p)))]


def standing_in(production, where):
    return [m for m in standing(production) if m.stands_in(where)]


def record_page(production, path):
    """One page for each file, whatever its name: a changed file is looked at again."""
    folder, hash_ = production.masters / 'checked', mark(path)
    return next(iter(sorted(folder.glob(f'*-{hash_}.json'))), folder / f'{path.stem}-{hash_}.json')


def record(production, path):
    return json.loads(read(record_page(production, path)) or 'null')


def keep(production, path, new):
    write(record_page(production, path), json.dumps(new, ensure_ascii=False, indent=1) + '\n')


def shut(production, path, name):
    """Why this piece may not go to the patron yet, one line for each reason. A production without masters asks nothing."""
    there = [m for m in standing(production) if m.must]
    if not there:
        return []
    kept = record(production, path)
    if kept is None:
        return [f'nobody looked whether it kept what was won: greenlight masters shows {name} THING[,THING]   (or: none "why")']
    return list(masters.missing(kept, there))


def say_it_too(production, path):
    kept = record(production, path)
    return masters.left_out(kept, standing(production)) if kept else []

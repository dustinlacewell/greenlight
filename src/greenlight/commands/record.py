"""File the talks between the director and the makers, word for word, from the sessions named under `talks`.

    greenlight record

Addresses, codes and home folders are masked. A mask has holes: read a page before you publish it."""
import json
from pathlib import Path

from greenlight.core import record
from greenlight.disk import Refusal, read, write


def arguments(parser):
    pass


def run(production, args):
    sessions = production.settings['talks']
    if not sessions:
        raise Refusal('No session is named under `talks` in greenlight.json, so there is nothing to file.')
    names = [*pieces(production), *production.department_names()]
    index, taken = [], set()
    for talk in sorted((t for s in sessions for t in record.talks(lines(production.top / s))), key=lambda t: t.said[0][0]):
        name = free(record.page_name(talk), taken)
        text = record.page(talk)
        if read(production.record / name) != text:
            write(production.record / name, text)
        index.append(record.index_entry(talk, name, names))
    write(production.record / 'index.json', json.dumps(index, indent=1, ensure_ascii=False) + '\n')
    print(f'{len(index)} talks in {production.shown(production.record)}')


def free(name, taken):
    """Two jobs of one name in one minute get two pages."""
    stem, n = name[:-3], 1
    while name in taken:
        n += 1
        name = f'{stem}-{n}.md'
    taken.add(name)
    return name


def pieces(production):
    return [f'{a}/{p.name}' for a in production.area_names() for p in (production.areas / a).glob('*') if p.is_dir()]


def lines(path):
    if not Path(path).is_file():
        raise Refusal(f'There is no session {path}.')
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            try:
                yield json.loads(line)
            except ValueError:
                pass     # the last line may be half written

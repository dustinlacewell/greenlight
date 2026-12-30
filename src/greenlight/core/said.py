"""Everything the patron has said and brought, each with a name of its own: what `greenlight watch` hands out. The name
belongs to the thing (its page, its time, its file), never to the sentence that tells of it."""
import hashlib
from dataclasses import dataclass, replace


@dataclass
class Said:
    id: str
    words: str
    unnamed: bool = False       # a verdict that names no file


def short(text):
    """A few signs for their own words, where a page gives a thing no name."""
    return hashlib.sha1(text.encode('utf-8')).hexdigest()[:8]


def numbered(all_said):
    """Two things of one name: the later ones are counted."""
    seen, out = {}, []
    for one in all_said:
        seen[one.id] = seen.get(one.id, 0) + 1
        out.append(one if seen[one.id] == 1 else replace(one, id=f'{one.id}#{seen[one.id]}'))
    return out


def note(n):
    return Said(f'note:{n.about}:{n.at}:{short(n.spoken)}', f'note, {n.about}: {n.words} ({n.at})')


def answer(sign, asked, given):
    return Said(f'answer:{sign}:{short(given)}', f'answer to "{asked}": {given}')


def verdict(page, v):
    pictures = f' {v.pictures}' if v.pictures else ''
    return Said(f'verdict:{page}:{v.at}:{v.work}', f'verdict, {v.grade}: "{v.words}" {v.work} ({v.at}){pictures}', unnamed=not v.file)


def heart(h):
    return Said(f'heart:{h.get("file")}:{h.get("at")}', f'heart: {h.get("file")} ({h.get("at")})')


def brought(name, size, what):
    return Said(f'file:{name}:{size}', f'file: {name} {what}')

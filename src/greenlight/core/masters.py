"""Masters: one standing version of each thing a film shows more than once (docs/formats/masters.md)."""
import re
from dataclasses import dataclass

HEADING = '## Must be there'
EVERYWHERE = 'film'
ANSWER = re.compile(r'^\W*([\w-]+) (\d+)\W+(yes|weak|no)\b[\s|:.,-]*(.*)$', re.M | re.I)
FEWEST_WORDS = 5


@dataclass
class Master:
    name: str
    places: list
    program: str
    picture: str
    must: dict       # {number: what has to be there}
    text: str

    def stands_in(self, where):
        """`where` is an area, a piece, or a folder below one."""
        above = {'/'.join(where.split('/')[:k + 1]) for k in range(where.count('/') + 1)}
        return bool({EVERYWHERE, *above} & set(self.places))


def parse(name, text):
    """None: a page that lists nothing is no master."""
    if f'\n{HEADING}' not in text:
        return None

    def label(key):
        found = re.search(rf'^{key}: *(.+)$', text, re.M)
        return found[1].strip().strip('`') if found else ''
    listed = text.split(f'\n{HEADING}')[1].split('\n## ')[0]
    must = dict(re.findall(r'^(\d+)\. (.+)$', listed, re.M))
    return Master(name, [p for p in re.split(r'[ ,]+', label('places')) if p], label('program'), label('picture'), must, text)


def asked(file, names, none=''):
    """The empty record of one piece: which masters it shows, or why it shows none."""
    return {'file': file, 'shows': names, **({'none': none} if none else {}), 'seen': {}, 'without': {}}


def answers(text):
    """{'boat 1': {word, saw}} out of what the looker said"""
    return {f'{name.lower()} {n}': {'word': word.lower(), 'saw': saw.strip()} for name, n, word, saw in ANSWER.findall(text)}


def missing(record, masters):
    """What keeps a piece in the house, held against the masters as they stand today."""
    standing = {m.name: m for m in masters}
    for name in record['shows']:
        for n, what in (standing[name].must.items() if name in standing else ()):
            word = record['seen'].get(f'{name} {n}', {}).get('word')
            if word != 'yes' and f'{name} {n}' not in record['without']:
                yield f'{name} {n} {FAULT[word]}: {what}'


FAULT = {None: 'was not looked at', 'no': 'is lost', 'weak': 'is weak'}


def left_out(record, masters):
    """What the patron has to hear with the piece."""
    features = {f'{m.name} {n}': what for m in masters for n, what in m.must.items()}
    return [f'{features.get(key, key)} Left out on purpose: {why}' for key, why in record['without'].items()]


def question(new_pictures, masters, picture_of):
    """The words for one fresh looker, who is told nothing else."""
    lines = ['You compare a new work with what was good in earlier ones. Be strict: a thing counts only if you see it plainly in the new pictures.', '',
             'Look first at the NEW pictures:', *new_pictures, '']
    for m in masters:
        if picture_of(m):
            lines += [f'Then look at the earlier picture of "{m.name}":', picture_of(m)]
        lines += ['Is each of these in the new pictures, as strongly as it was?', *(f'{m.name} {n}: {what}' for n, what in m.must.items()), '']
    return '\n'.join(lines + ['Answer with one line for each, nothing else, in exactly this form:', 'NAME NUMBER yes | what you see in the new pictures',
                              'Write "weak" instead of "yes" if it is there but clearly less than before, and "no" if it is not there. Open no other file.'])

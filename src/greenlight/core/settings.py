"""What greenlight.json may say (docs/greenlight-json.md), and the one sentence for what neither half can use.

Its twin is site/shared/settings.ts; cases/settings.json holds them to each other. Pure."""
import json
import math
import re
from datetime import datetime

# `?`: empty has a meaning of its own. `name`: empty stands for the default.
# Every setting somebody knows, what it takes, and one that would be right. A group stands before what is in it.
SHAPE = (
    ('name', 'name', '"My film"'),
    ('patron', 'name', '"the patron"'),
    ('strangers', ('whole', 0), '3'),
    ('since', 'time', '"2027-03-02 09:00"'),
    ('week', 'group', '{"aim": 96}'),
    ('week.starts', 'time', '"2027-03-01 09:00"'),
    ('week.ends', 'time', '"2027-03-08 09:00"'),
    ('week.from', ('number', 0, 100), '0'),
    ('week.aim', ('number', 0, 100), '96'),
    ('paths', 'group', '{"output": "studio/output"}'),
    ('paths.vision', 'folder', '"studio/vision"'),
    ('paths.departments', 'folder', '"studio/departments"'),
    ('paths.in_this_film', 'folder?', '"studio/vision/departments"'),
    ('paths.areas', 'folder', '"studio/areas"'),
    ('paths.knowledge', 'folder', '"studio/knowledge"'),
    ('paths.stock', 'folder', '"studio/stock"'),
    ('paths.masters', 'folder', '"studio/masters"'),
    ('paths.words', 'path', '"studio/words.md"'),
    ('paths.record', 'folder', '"studio/record"'),
    ('paths.verdicts', 'folder', '"studio/verdicts"'),
    ('paths.output', 'folder', '"studio/output"'),
    ('paths.shared_output', 'folder?', '"studio/output"'),
    ('paths.intake', 'folder', '"intake"'),
    ('paths.cache', 'folder', '"cache"'),
    ('paths.efforts', 'folder', '"studio/efforts"'),
    ('not_pieces', 'texts', '["code"]'),
    ('talks', 'texts', '["talks/director.jsonl"]'),
    ('read_whole', 'texts', '["the-work.md"]'),
    ('find', 'group', '{"also": [], "not": []}'),
    ('find.also', 'paths', '["studio/*.py"]'),
    ('find.not', 'paths', '["studio/knowledge"]'),
    ('also', 'group', '{"clock": {}, "show": []}'),
    ('also.clock', 'named', '{"BETS": "python bets.py"}'),
    ('also.show', 'texts', '["python look.py {file}"]'),
    ('queue', 'group', '{"seats": 4}'),
    ('queue.seats', ('whole', 1), '4'),
    ('queue.share', ('number', 0, 80), '25'),
    ('queue.old_lock', 'path?', '"cache/card.lock"'),
    ('queue.ordinary', 'texts', '["all"]'),
    ('queue.memory', 'group', '{"soft": 10, "hard": 14}'),
    ('queue.memory.soft', ('number', 0), '10'),
    ('queue.memory.hard', ('number', 0), '14'),
    ('queue.frozen', 'folder?', '"cache/frozen"'),
    ('queue.living', 'paths', '["engine"]'),
    ('queue.may_read_living', 'paths', '["engine/release"]'),
    ('queue.code', 'texts', '[".show"]'),
    ('sweep', 'group', '{"days": 2}'),
    ('sweep.days', ('number', 0), '2'),
    ('share', 'paths', '["stock/sound"]'),
    ('peers', 'named', '{"next-door": "C:/films/next-door"}'),
    ('site', 'group', '{"port": 8791}'),
    ('site.port', ('whole', 1, 65535), '8791'),
    ('site.youtube', 'path?', '"production/youtube.json"'),
    ('site.dailies', 'folder?', '"studio/dailies"'),
    ('site.older', 'paths', '["studio/shots"]'),
    ('site.bets', 'path?', '"studio/vision/bets.md"'),
    ('director', 'group', '{"asks": true}'),
    ('director.model', 'text', '"opus"'),
    ('director.read_whole', 'paths', '["studio/vision/the-work.md"]'),
    ('director.asks', 'yes', 'true'),
    ('director.hour', 'path?', '"studio/departments/production/checks/the-hour.md"'),
    ('director.hears', 'yes', 'false'),
    ('director.handover', 'texts', '["C:/notes/how-we-work.md"]'),
)
RIGHT = {
    'group': 'an object', 'name': 'text', 'text': 'text', 'texts': 'a list of texts', 'named': 'an object of texts', 'yes': 'true or false',
    'time': 'a time, or empty', 'folder': 'a folder inside the production', 'folder?': 'a folder inside the production, or empty',
    'path': 'a path inside the production', 'path?': 'a path inside the production, or empty', 'paths': 'a list of paths inside the production',
}
TIME = re.compile(r'(?:(\d{4})-(\d\d?)-(\d\d?) (\d\d?):(\d\d?)|(\d\d)-(\d\d) (\d\d):(\d\d))', re.ASCII)
NOT_JSON = 'greenlight.json is not valid JSON: look for a comma, quote or bracket that is missing or too much.'
NOT_ONE = 'greenlight.json must hold one object, like {"name": "My film"}.'


class Wrong(Exception):
    """What was found instead; `holds`: it is one thing in a list or a group."""
    def __init__(self, found, holds=False):
        super().__init__(found)
        self.found, self.holds = found, holds


def inside_path(value):
    """The path as it is written everywhere, or None where it is no path inside the production."""
    if not isinstance(value, str) or re.match(r'[/\\]|[a-z]:', value, re.IGNORECASE):
        return None
    parts = [part for part in re.split(r'[/\\]', value) if part not in ('', '.')]
    return '/'.join(parts) if parts and '..' not in parts else None


def is_time(text):
    found = TIME.fullmatch(text)
    if not found:
        return False
    parts = [int(part) for part in found.groups() if part is not None]
    try:
        datetime(*([2000] if len(parts) == 4 else []), *parts)
    except ValueError:
        return False
    return True


def number(value, sort, least, most=math.inf):
    fits = type(value) in (int, float) and math.isfinite(value) and least <= value <= most
    if not fits or sort == 'whole' and value != int(value):
        raise Wrong(value)
    return int(value) if value == int(value) else value


def listed(value, one):
    if not isinstance(value, list):
        raise Wrong(value)
    out = [one(item) for item in value]
    if None in out:
        raise Wrong(value[out.index(None)], True)
    return out


def taken(kind, value):
    """The value as it is taken; Wrong where it can't be."""
    def only(out):
        if out is None:
            raise Wrong(value)
        return out
    text = value if isinstance(value, str) else None
    if not isinstance(kind, str):
        return number(value, *kind)
    if kind == 'group':
        return only(value if isinstance(value, dict) else None)
    if kind in ('name', 'text'):
        return only(text).strip()
    if kind == 'yes':
        return only(value if isinstance(value, bool) else None)
    if kind == 'time':
        time = only(text).strip()
        return only(time if not time or is_time(time) else None)
    if kind in ('folder', 'path'):
        return only(inside_path(value))
    if kind in ('folder?', 'path?'):
        return only('' if value == '' else inside_path(value))
    if kind == 'paths':
        return listed(value, inside_path)
    if kind == 'texts':
        return listed(value, lambda item: item if isinstance(item, str) else None)
    named = only(value if isinstance(value, dict) else None)
    for text in named.values():
        if not isinstance(text, str):
            raise Wrong(text, True)
    return named


def right(kind):
    if isinstance(kind, str):
        return RIGHT[kind]
    sort, least, *most = kind
    return f'a {"whole number" if sort == "whole" else "number"} from {least}' + (f' to {most[0]}' if most else '')


def shown(value):
    """How a sentence shows what was found: the same words in both halves."""
    if value is None or isinstance(value, (str, bool)):
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, (list, dict)):
        return 'a list' if isinstance(value, list) else 'an object'
    if not -1e15 < value < 1e15:
        return 'a far too large number'
    return str(int(value)) if value == int(value) else 'a number with a fraction'


def _no_constant(name):
    raise ValueError(name)      # NaN and Infinity are no JSON


def read_settings(text):
    """{'settings': as they may be used, folders written one way} or {'refused': the sentence for the first that may not}"""
    page = text.removeprefix('\ufeff')
    try:
        everything = json.loads(page, parse_constant=_no_constant) if page.strip() else {}
    except ValueError:
        return {'refused': NOT_JSON}
    if not isinstance(everything, dict):
        return {'refused': NOT_ONE}
    for name, kind, like in SHAPE:
        *groups, key = name.split('.')
        holder = everything
        for group in groups:
            holder = holder.get(group, {})
        if key not in holder:
            continue
        try:
            value = taken(kind, holder[key])
        except Wrong as wrong:
            verb = 'holds' if wrong.holds else 'is'
            return {'refused': f'{name} in greenlight.json must be {right(kind)}, like {like}; it {verb} {shown(wrong.found)}.'}
        if kind == 'name' and not value:
            del holder[key]
        else:
            holder[key] = value
    return {'settings': everything}

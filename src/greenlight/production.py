"""The one place that finds greenlight.json and turns names into folders. Nobody else builds a path."""
import os
from datetime import datetime
from pathlib import Path

from greenlight.core import pages, times
from greenlight.core.settings import read_settings
from greenlight.disk import Refusal, read

SETTINGS = 'greenlight.json'
DEFAULTS = {
    'name': 'the film',
    'patron': 'the patron',
    'strangers': 3,
    'since': '',
    'week': {'starts': '', 'ends': '', 'from': 0, 'aim': 96},
    'paths': {
        'vision': 'studio/vision',
        'departments': 'studio/departments',
        'in_this_film': '',
        'areas': 'studio/areas',
        'knowledge': 'studio/knowledge',
        'stock': 'studio/stock',
        'masters': 'studio/masters',
        'words': 'studio/words.md',
        'record': 'studio/record',
        'verdicts': 'studio/verdicts',
        'output': 'studio/output',
        'shared_output': '',
        'intake': 'intake',
        'cache': 'cache',
    },
    'not_pieces': [],
    'talks': [],
    'read_whole': [],
    'find': {'also': [], 'not': []},
    'also': {'clock': {}, 'show': []},
    'queue': {
        'seats': 4,
        'share': 25,
        'old_lock': '',
        'ordinary': [],
        'memory': {'soft': 10, 'hard': 14},
        'frozen': '',
        'living': [],
        'may_read_living': [],
        'code': [],
    },
    'sweep': {'days': 2},
}
FILMS = ('.mp4', '.webm', '.mov', '.mkv')


def clock(environment=os.environ):
    """The time of now. GREENLIGHT_NOW="2027-03-02T14:05:00" lets it stand still: for site/tools/both.ts alone, which compares two runs."""
    fixed = environment.get('GREENLIGHT_NOW')
    return datetime.fromisoformat(fixed) if fixed else datetime.now()


def with_defaults(given, defaults=DEFAULTS):
    """Every key has a default; a group is filled up key by key."""
    out = dict(given)
    for key, value in defaults.items():
        out[key] = with_defaults(given.get(key, {}), value) if isinstance(value, dict) else given.get(key, value)
    return out


def find(start=None, environment=os.environ):
    """The production we stand in. GREENLIGHT_PRODUCTION names another; GREENLIGHT_CONFIG a settings file elsewhere."""
    config, named = environment.get('GREENLIGHT_CONFIG'), environment.get('GREENLIGHT_PRODUCTION')
    around = above(Path(start or Path.cwd()).resolve())
    if named or config:
        top = Path(named or Path(config).resolve().parent)
        if around and around != top.resolve():
            raise Refusal(f'You stand in the production {around}, but the environment names {top.resolve()}. Nothing was done. '
                          'Take GREENLIGHT_PRODUCTION and GREENLIGHT_CONFIG out of the environment to work here, or go there first.')
        return Production(top, config)
    if around:
        return Production(around)
    raise Refusal(f'No {SETTINGS} here or above. Begin a production: greenlight init FOLDER')


def above(here):
    """The production a folder lies in, if any."""
    return next((folder for folder in (here, *here.parents) if (folder / SETTINGS).is_file()), None)


PACKAGE = Path(__file__).resolve().parent


def checkout():
    """The top of the repository this runs from; None when it is installed."""
    top = PACKAGE.parent.parent
    return top if (top / 'pyproject.toml').is_file() else None


def craft_folder(environment=os.environ):
    """The shared departments: beside the source in a checkout, inside the package when installed."""
    if named := environment.get('GREENLIGHT_CRAFT'):
        return Path(named)
    return (checkout() or PACKAGE) / 'craft'


class Production:
    def __init__(self, top, config=None, clock=clock, craft=None):
        self.top = Path(top).resolve()
        self.config = Path(config).resolve() if config else self.top / SETTINGS
        self.clock = clock
        self.craft = Path(craft) if craft else craft_folder()
        text = read(self.config)
        if not text:
            raise Refusal(f'{self.config} is missing or empty.')
        given = read_settings(text)
        if 'refused' in given:
            raise Refusal(given['refused'])
        self.settings = with_defaults(given['settings'])

    # ---- the time
    def now(self):
        return times.stamp(self.clock())

    def when(self, stamp):
        return times.when(stamp, self.clock())

    def counts(self, stamp):
        """Is it from the time this production keeps with greenlight? `since` in the settings; empty: everything counts"""
        since, at = self.when(self.settings['since']), self.when(stamp)
        return not since or bool(at) and at >= since

    # ---- folders named in the settings
    def folder(self, name):
        return self.top / self.settings['paths'][name]

    @property
    def name(self): return self.settings['name']
    @property
    def patron(self): return self.settings['patron']
    @property
    def vision(self): return self.folder('vision')
    @property
    def departments(self): return self.folder('departments')
    @property
    def areas(self): return self.folder('areas')
    @property
    def knowledge(self): return self.folder('knowledge')
    @property
    def stock(self): return self.folder('stock')
    @property
    def in_this_film(self):
        """One page for each department: what holds for this film and need not hold for another"""
        return self.folder('in_this_film') if self.settings['paths']['in_this_film'] else self.vision / 'departments'
    @property
    def masters(self): return self.folder('masters')
    @property
    def words(self): return self.folder('words')
    @property
    def record(self): return self.folder('record')
    @property
    def verdicts(self): return self.folder('verdicts')
    @property
    def output(self): return self.folder('output')
    @property
    def heart_copies(self): return (self.folder('shared_output') if self.settings['paths']['shared_output'] else self.output) / 'hearts'
    @property
    def cache(self): return self.folder('cache')
    @property
    def own_cache(self): return self.cache / 'greenlight'

    # ---- pages the command writes
    @property
    def open(self): return self.departments / 'production/open'
    @property
    def look_backs(self): return self.open / 'look-backs'
    @property
    def hand_ins(self): return self.open / 'hand-ins'
    @property
    def board(self): return self.open / 'board.md'
    @property
    def begun(self): return self.open / 'begun.md'
    @property
    def gates(self): return self.open / 'gates.md'
    @property
    def pace(self): return self.open / 'pace.md'
    @property
    def swept(self): return self.open / 'swept.md'
    @property
    def wants(self): return self.vision / 'wants.md'
    @property
    def notes(self): return self.vision / 'notes.md'
    @property
    def questions(self): return self.vision / 'questions.md'
    @property
    def cut(self): return self.vision / 'cut.json'
    @property
    def timeline(self): return self.vision / 'timeline.json'
    @property
    def hearts(self): return self.vision / 'hearts.json'
    @property
    def the_work(self): return self.vision / 'the-work.md'
    @property
    def sent(self): return self.verdicts / 'sent.md'

    def look_back(self, job): return self.look_backs / f'{job}.md'
    def verdict_page(self, area): return self.verdicts / f'{area}.md'
    def way(self, area): return self.areas / area / 'the-way-through.md'
    def won(self, area): return self.areas / area / 'won.md'
    def idea(self, piece): return self.areas / piece / 'idea.md'
    def talk(self, piece): return self.areas / piece / 'room/talk.md'
    def feed(self, piece): return self.areas / piece / 'room/feed.jsonl'
    def told(self, who): return self.own_cache / 'feed' / f'{who}.json'
    def heard(self, piece, who): return self.areas / piece / f'room/.heard-{who}'
    def journal(self, department): return self.departments / department / 'journal.md'

    def feeds(self):
        """[(place, page)] of every feed there is, down to a folder below a folder of a piece"""
        found = [p for deep in range(1, 5) for p in self.areas.glob('/'.join(['*'] * deep) + '/room/feed.jsonl')]
        return [(p.parents[1].relative_to(self.areas).as_posix(), p) for p in sorted(found)]

    def brought(self):
        """What the patron laid into the intake"""
        return [p for p in sorted(self.folder('intake').rglob('*')) if p.is_file() and not p.name.startswith('.') and p.suffix not in ('.half', '.lock')]

    def verdict_pages(self):
        return [p for p in sorted(self.verdicts.glob('*.md')) if p.name != 'sent.md']

    # ---- departments: the shared craft first, then what this production added
    def layers(self, department):
        return [folder / department for folder in (self.craft, self.departments)]

    def department_names(self):
        return sorted({p.parent.name for top in (self.craft, self.departments) for p in top.glob('*/department.md')})

    def craft_pages(self, department, kind):
        """{file name: path} of `handbook` or `checks`; the production's own page replaces a shared one of that name"""
        return {p.name: p for layer in self.layers(department) for p in sorted((layer / kind).glob('*.md'))}

    def department_card(self, department):
        return next((p for p in (layer / 'department.md' for layer in reversed(self.layers(department))) if p.is_file()), None)

    def checklists(self):
        """The page with the director's questions"""
        return self.craft_pages('production', 'checks').get('director.md')

    # ---- paths as they are written in pages
    def rel(self, path):
        """From the production's top, with slashes."""
        path = Path(path)
        tries = [path] if path.is_absolute() else [self.top / path, Path.cwd() / path]
        inside = [full for full in (t.resolve() for t in tries) if full.is_relative_to(self.top)]
        if not inside:
            raise Refusal(f'{path} lies outside {self.top}.')
        best = next((full for full in inside if full.exists()), inside[0])
        return best.relative_to(self.top).as_posix()

    def file(self, path):
        """A file that must exist, as (path, how pages name it)"""
        name = self.rel(path)
        if not (self.top / name).is_file():
            raise Refusal(f'{path}: no such file.')
        return self.top / name, name

    def shown(self, path):
        """How to name one of our own or the shared pages to somebody who wants to open it"""
        path = Path(path)
        return path.relative_to(self.top).as_posix() if path.is_relative_to(self.top) else path.as_posix()

    def page_named(self, name):
        """A file as a maker names it: from the top, from the departments, or from the folder above departments, stock or masters. None: no such file"""
        for start in (self.top, self.departments, self.departments.parent, self.stock.parent, self.masters.parent):
            for full in ((start / name).resolve(), (start / name / 'card.md').resolve()):     # a thing in stock may be named by its folder
                if full.is_file() and full.is_relative_to(self.top):
                    return full
        return None

    def hands_on(self, path):
        """Is this a page, a check or a tool that the next maker is handed? A journal, an exam and the open work are not."""
        path = Path(path).resolve()
        if path.is_relative_to(self.departments):
            inside = path.relative_to(self.departments).parts
            return 'open' not in inside and inside[-1] != 'journal.md' and not any(p.startswith('exam') for p in inside[1:])
        return self.keeps(path) or path.is_relative_to(self.in_this_film.resolve())

    def keeps(self, path):
        """Does it lie where a thing that was won stands ready for others?"""
        return any(Path(path).resolve().is_relative_to(home) for home in (self.stock, self.masters))

    # ---- areas and pieces
    def area_names(self):
        return sorted(p.name for p in self.areas.glob('*') if p.is_dir() and not p.name.startswith(('_', '.')))

    def place(self, name):
        """AREA, AREA/PIECE, a folder below a piece, or `-`; checked"""
        name = name.replace('\\', '/').strip('/')
        if name == '-':
            return name
        if not (self.areas / name).is_dir() or name in ('', '.') or '..' in name:
            raise Refusal(f'There is no area or piece `{name}`. Lay it down first: greenlight new piece AREA/PIECE "what happens"')
        return name

    def somewhere(self, name):
        """A place that has a folder, so that people can talk about it"""
        name = self.place(name)
        if name == '-':
            raise Refusal('`-` has no room. Name an AREA or AREA/PIECE.')
        return name

    def piece_names(self, area):
        """The folders of an area that are pieces: not its room, and none that greenlight.json names in `not_pieces`"""
        beside = {'room', *self.settings['not_pieces']}
        return sorted(p.name for p in (self.areas / area).glob('*') if p.is_dir() and not p.name.startswith(('_', '.')) and p.name not in beside)

    def what(self, path):
        return pages.what(read(path))

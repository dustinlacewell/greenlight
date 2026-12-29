"""A frozen copy of the code a job runs from, so that everybody may go on editing while it waits and runs. Code that changes under a
running renderer has stopped the card more than once.

    copy = Freezer(top, folder, living).freeze('light', 'studio/areas/harbour/quay/draw.py', ['studio/stock/fog'])
    copy.folder, copy.program          where it lies, and the program in it
    copy.refused                       [(page, line, what it says, why)]: still leads to living code
    copy.told                          sentences for the maker

The copy keeps the paths below the top of the production. Full paths to living code, and paths put together from a name that means
the top, are led into it (core/living.py). Only pages the program can reach are led and judged: a folder brings much along that
nobody uses, and a maker must not be turned away for a sketch of somebody else."""
import contextlib
import os
import shutil
import time
from pathlib import Path

from greenlight.core.living import SCANNED, Leader
from greenlight.core.reach import Reach
from greenlight.disk import Refusal

LARGEST = 2_000_000                       # a larger file of code is a table; the maker is told that it stays behind
TABLES = ('.npy', '.npz', '.bin')         # linked, not copied: they are large and seldom change
DEEP = 3                                  # folders deep that a folder named by the maker is copied
TREE = 1500, 25_000_000                   # files and bytes of code that one path may bring along
MARK = '.greenlight-copy'
KEPT_DAYS = 14


class Frozen:
    def __init__(self, folder):
        self.folder, self.program, self.refused, self.told = folder, None, [], []


class Freezer:
    def __init__(self, top, folder, living, clock=time.time):
        self.top, self.folder, self.living, self.clock = Path(top), Path(folder), living, clock

    def freeze(self, who, program, folders=()):
        program = self.way(program)
        if self.kind(program) != 'file':
            raise Refusal(f'There is no program {program} in {self.top}.')
        self.copy = Frozen(self._new_folder(who))
        self.pages, self.linked, self.left_out, self.seen, self.brought = [], [], [], {}, {}
        self.leader = Leader(str(self.top), str(self.copy.folder), self.living, self)
        for folder in (program.rpartition('/')[0], *map(self.way, folders)):
            if self.kind(folder) != 'folder':
                raise Refusal(f'There is no folder {folder} in {self.top}.')
            for here, files in self._walk(folder, DEEP):
                self._bring_files(here, files)
        self._lead(program)
        self.copy.program = self.copy.folder / program
        self._tell()
        return self.copy

    def way(self, path):
        """From the top on, with forward strokes"""
        full = Path(os.path.abspath(self.top / _windows_way(path)))
        try:
            return full.relative_to(self.top).as_posix()
        except ValueError:
            raise Refusal(f'{path} does not lie in {self.top}.') from None

    def clear_old(self):
        """Copies of two weeks ago; no job waits so long. Only those with our mark: other tools may keep theirs beside them"""
        for mark in self.folder.glob(f'*/{MARK}'):
            with contextlib.suppress(OSError):
                if self.clock() - mark.stat().st_mtime > KEPT_DAYS * 86400:
                    shutil.rmtree(mark.parent, ignore_errors=True)

    # ---- what core/living.py asks
    def kind(self, way):
        full = self.top / way
        return 'folder' if full.is_dir() else 'file' if full.is_file() else None

    def has_code(self, way):
        return any(self.living.is_code(f) for f in next(os.walk(self.top / way), ((), (), ()))[2])

    def code_below(self, way):
        if way not in self.seen:
            self.seen[way] = any(self.living.is_code(f) for _, files in self._walk(way) for f in files)
        return self.seen[way]

    def bring(self, way, tree):
        self.known_here.add(way)
        if (way, tree) not in self.brought:
            self.brought[way, tree] = self._bring(way, tree)
        return self.brought[way, tree]

    def _bring(self, way, tree):
        found = list(self._walk(way, None if tree else 1))
        code = [self.top / here / f for here, files in found for f in files if self.living.is_code(f)]
        if tree and (len(code) > TREE[0] or sum(f.stat().st_size for f in code) > TREE[1]):
            return False
        for here, files in found:
            self._bring_files(here, files, tables=True)
        return True

    # ---- copying
    def _new_folder(self, who):
        name = ''.join(c if c.isalnum() or c in '-_' else '-' for c in who)
        name += f'-{time.strftime("%m%d-%H%M%S", time.localtime(self.clock()))}-{os.getpid()}'
        for more in ('', *(f'-{n}' for n in range(2, 1000))):
            with contextlib.suppress(FileExistsError):
                (self.folder / (name + more)).mkdir(parents=True)
                (self.folder / (name + more) / MARK).touch()
                return self.folder / (name + more)

    def _walk(self, way, deep=None):
        """(folder, its files), without what programs leave behind, and never into our own copies"""
        start = self.top / way
        for here, folders, files in os.walk(start):
            level = len(Path(here).relative_to(start).parts) + 1
            folders[:] = [] if deep and level >= deep else [f for f in folders if f != '__pycache__' and not f.startswith('.git') and Path(here, f) != self.folder]
            yield Path(here).relative_to(self.top).as_posix(), files

    def _bring_files(self, folder, files, tables=False):
        for name in files:
            way = name if folder in ('', '.') else f'{folder}/{name}'
            old, new = self.top / way, self.copy.folder / way
            if new.exists() or not (self.living.is_code(name) or tables and name.lower().endswith(TABLES)):
                continue
            new.parent.mkdir(parents=True, exist_ok=True)
            large = old.stat().st_size > LARGEST
            if large and not tables:
                self.left_out.append(way)
            elif large or not self.living.is_code(name):
                self._link(old, new)
                self.linked.append(way)
            else:
                shutil.copy2(old, new)
                self.pages.append(way)
                if way.lower().endswith('.py'):
                    self.leader.learn(_text(new))

    @staticmethod
    def _link(old, new):
        try:
            os.link(old, new)
        except OSError:                     # another drive, or a disk without links
            shutil.copy2(old, new)

    def _lead(self, program):
        """The program first, then page after page that one of those before may use"""
        reach, page = Reach(), program
        left = self.pages
        while page:
            left.remove(page)
            self.known_here = {page.rpartition('/')[0]}
            text = self._lead_page(page)
            reach.read(text, page.lower().endswith('.py'), self.known_here)
            page = next((p for p in left if p.lower().endswith(SCANNED) and reach.uses(p)), None)

    def _lead_page(self, way):
        page = self.copy.folder / way
        old = _text(page)
        new, refused = self.leader.lead(old, way.lower().endswith('.py'))
        self.copy.refused += [(way, *r) for r in refused]
        if new != old:
            os.chmod(page, 0o666)
            page.write_bytes(new.encode('utf-8', 'surrogateescape'))
        return new

    def _tell(self):
        if self.linked:
            self.copy.told.append(f'Linked, not copied, so a change would show through: {_some(self.linked)}')
        if self.left_out:
            self.copy.told.append(f'Not copied, over {LARGEST // 1_000_000} MB: {_some(self.left_out)}')


def _text(page):
    return page.read_bytes().decode('utf-8', 'surrogateescape')


def _some(names, most=3):
    return ', '.join(names[:most]) + (f' and {len(names) - most} more' if len(names) > most else '')


def _windows_way(path):
    """/c/film/x, as the shells of Git write it, for C:/film/x"""
    path = str(path)
    if os.name == 'nt' and len(path) > 2 and path[0] == path[2] == '/' and path[1].isalpha():
        return f'{path[1]}:{path[2:]}'
    return path

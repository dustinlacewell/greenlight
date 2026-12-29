"""Which pages of a frozen copy can the program reach? A folder brings much along that nobody uses, and no maker should be turned
away for a sketch of somebody else. Pure: names and words, no files.

It says yes too often rather than too seldom. What it misses is seen while the job runs (queue/on_start)."""
import fnmatch
import re

from greenlight.core.living import SCANNED, silent

ENDINGS = '|'.join(re.escape(e) for e in sorted(SCANNED, key=len, reverse=True))
MADE_UP = re.compile(rf'''(endswith\(\s*)?['"]?([^'"/\\\s]*)({ENDINGS})(?!\w)''')
HOLES = re.compile(r'%\(\w+\)\w|%\d*\w|\{[^}]*\}|\*')


class Reach:
    def __init__(self):
        self.names, self.words, self.folders = set(), set(), set()      # pages and words named so far; folders the pages so far know
        self.patterns = set()                                           # (folder, `sun-*.cu`): names put together while it runs

    def read(self, text, python, folders):
        """One more page that is used; folders: its own, and those its paths lead to"""
        if python:
            for start, end in sorted(silent(text), reverse=True):
                text = text[:start] + text[end:]
            self.names |= imported(text)
        self.words |= set(re.findall(r'[\w.-]+', text))
        self.folders |= folders
        for harmless, stem, ending in MADE_UP.findall(text):
            name = HOLES.sub('*', stem) + ending
            if '*' in name or not stem and not harmless:
                self.patterns |= {(folder, name if stem else '*' + ending) for folder in folders}
            else:
                self.names.add(name)

    def uses(self, page):
        folder, _, name = page.rpartition('/')
        if name == '__init__.py':
            return folder.rpartition('/')[2] + '.py' in self.names
        if name in self.names and (folder in self.folders or folder.rpartition('/')[2] in self.words):
            return True
        return any(folder == f and fnmatch.fnmatchcase(name, p) for f, p in self.patterns)


def imported(text):
    """`import fog, lamp` and `from fog import thick` as fog.py, lamp.py, thick.py"""
    out = set()
    for found in re.findall(r'^[ \t]*(?:import|from)[ \t]+([^\n#;]+)|[;:][ \t]*(?:import|from)[ \t]+([^\n#;]+)', text, re.M):
        out |= set(re.findall(r'\w+', ' '.join(found)))
    out |= set(re.findall(r'''(?:import_module|__import__)\(\s*['"](?:\w+\.)*(\w+)''', text))
    return {name + '.py' for name in out}

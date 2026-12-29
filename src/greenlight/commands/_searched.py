"""Where a production keeps what it knows, and which kind of page lies where."""
import os
from pathlib import Path

NEVER = ('__pycache__', 'node_modules', 'exam-answers.md')        # who takes an exam must not stumble over its answers


def files(production):
    """{name: path} of every page and program that `find` reads"""
    left_out = {(production.top / p).resolve() for p in production.settings['find']['not']} | {production.words.resolve()}
    homes = (production.vision, production.in_this_film, production.verdicts, production.masters, production.stock, production.areas,
             production.departments, production.knowledge, production.craft)
    found = {}
    for home in homes:
        for path in walk(home.resolve(), left_out):
            found[production.shown(path)] = path
    for path in also(production):
        found[production.shown(path)] = path
    return dict(sorted(found.items()))


def also(production):
    return [p.resolve() for name in production.settings['find']['also'] for p in sorted(production.top.glob(name)) if p.is_file()]


def walk(folder, left_out):
    if not folder.is_dir() or folder in left_out:
        return
    for entry in os.scandir(folder):
        path = Path(entry.path)
        if entry.name in NEVER or entry.name.startswith('.') or path in left_out:
            continue
        if entry.is_dir():
            yield from walk(path, left_out)
        elif entry.name.endswith(('.md', '.py')):
            yield path


def kinds(production, names):
    """{page: its group}, for {page: its name}"""
    homes = [(home.resolve(), kind) for home, kind in (
        (production.masters, stands), (production.stock, stock), (production.areas, happened), (production.knowledge, facts),
        (production.departments, of_a_department), (production.craft, craft),
        (production.in_this_film, rules), (production.verdicts, rules), (production.vision, rules))]
    lists = {production.shown(p) for p in (production.wants, production.notes)}
    return {page: 'happened' if name in lists else kind(production.top / name, homes) for page, name in names.items()}


def kind(path, homes):
    return next((group(path.relative_to(home).parts) for home, group in homes if path.is_relative_to(home)), 'rules')     # named in `find.also`


def stands(_): return 'stands'
def stock(parts): return 'stands' if parts[-1] == 'card.md' else 'craft'
def happened(_): return 'happened'
def facts(_): return 'facts'
def craft(_): return 'craft'
def rules(_): return 'rules'


def of_a_department(parts):
    """Its card and all that it hands on; not its journal, its exam and its open work"""
    handed_on = len(parts) > 1 and parts[-1] not in ('journal.md', 'exam-results.md') and parts[1] not in ('open', 'exam')
    return 'craft' if handed_on else 'happened'

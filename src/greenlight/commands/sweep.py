"""Clean up scratch files by a fixed rule, so that nobody has to be asked.

    greenlight sweep              what may go, and what stays for which reason
    greenlight sweep --do         remove it

Only files in the `cache` folder, older than `sweep.days`, that git does not keep, that nobody gave a heart, that no page names,
and that do not lie in the owner's film.
Links are never followed. What was removed is written into departments/production/open/swept.md."""
import json
import os
import re
import subprocess
import time
from collections import Counter
from pathlib import Path

from greenlight.commands._waiting import hearts
from greenlight.core import sweep
from greenlight.core.pages import top
from greenlight.disk import append_line, read, rewrite

TITLE = top('what was cleaned away, and when', 'raw', 'computed', 'written by greenlight sweep', 'Swept')
DAY = 86400


def arguments(parser):
    parser.add_argument('--do', action='store_true')


def run(production, args):
    may_go, stays = sort(production)
    size = sum(p.stat().st_size for p in may_go)
    for reason, count in stays.most_common():
        print(f'{count} files stay: {reason}')
    print(f'{len(may_go)} files may go, {size / 1e6:.1f} MB')
    if not (args.do and may_go):
        return
    gone = [p for p in may_go if remove(p)]
    bare(production)
    if not production.swept.exists():
        rewrite(production.swept, lambda text: text or TITLE)
    append_line(production.swept, f'- {production.now()}: {len(gone)} files, {size / 1e6:.1f} MB\n')
    print(f'{len(gone)} removed')


def sort(production):
    tracked, named = git_files(production), named_paths(production) | in_the_film(production)
    loved = {h.get(k) for h in hearts(production) for k in ('file', 'copy')}
    days, now, may_go, stays = production.settings['sweep']['days'], time.time(), [], Counter()
    for path in files(production):
        why = sweep.reasons(production.shown(path), (now - path.stat().st_mtime) / DAY, days, tracked, named, loved)
        stays.update(why[:1])
        if not why:
            may_go.append(path)
    return may_go, stays


def files(production):
    """Never through a link, never our own state"""
    for folder, inside, names in os.walk(production.cache, followlinks=False):
        here = Path(folder)
        inside[:] = [d for d in inside if here / d != production.own_cache and not is_link(here / d)]
        yield from (here / n for n in names if not (here / n).is_symlink())


def is_link(folder):
    return folder.is_symlink() or getattr(os.path, 'isjunction', lambda _: False)(folder)


def git_files(production):
    try:
        said = subprocess.run(['git', '-C', str(production.top), 'ls-files', '-z'], capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:
        return set()
    return set(said.stdout.split('\0')) - {''} if said.returncode == 0 else set()


def named_paths(production):
    """Every path below the cache that a page of the production writes down"""
    cache = re.escape(production.settings['paths']['cache'])
    found = set()
    for folder in (production.vision, production.departments, production.areas, production.verdicts, production.stock, production.knowledge):
        for page in folder.rglob('*.md'):
            found |= set(re.findall(rf'{cache}/[\w./-]*[\w-]', read(page)))
    return found


def in_the_film(production):
    """The films of the owner's cut.json. A broken one stops the sweep: nobody knows what it names."""
    cut = json.loads(read(production.cut) or '{}')
    clips = [c for s in cut.get('sections', []) for c in s.get('clips', [])]
    return {c['file'] for c in clips if c.get('file')} | set(cut.get('stands', {}).values())


def remove(path):
    try:
        path.unlink()
        return True
    except OSError:
        return False     # somebody has it open: next time


def bare(production):
    """Empty folders go too; one that still holds something stays."""
    for folder, _, _ in sorted(os.walk(production.cache, followlinks=False), key=lambda x: -len(x[0])):
        if folder != str(production.cache):
            try:
                os.rmdir(folder)
            except OSError:
                pass

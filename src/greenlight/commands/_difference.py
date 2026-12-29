"""What is different in a page since a moment. Git knows it to the line; without git the clock of the file says only that it was changed."""
import re
import shutil
import subprocess

from greenlight.disk import mtime, read

MOST = 6000     # signs of one page's difference that are kept: enough to judge it


def difference(production, path, since):
    """The changed lines, committed or not; None when nothing changed. `since` is a datetime."""
    touched = mtime(path) >= since.timestamp()
    if not _in_git(production):
        return '' if touched else None
    name = path.relative_to(production.top.resolve()).as_posix()
    base = _git(production, 'rev-list', '-1', f'--before={since:%Y-%m-%d %H:%M:%S}', 'HEAD').strip()
    if base and _git(production, 'ls-tree', '--name-only', base, '--', name).strip():
        lines = _git(production, 'diff', '-U1', '--ignore-space-at-eol', base, '--', name)
        found = re.search(r'^(@@|Binary files).*', lines, re.M | re.S)
        return found[0].rstrip('\n')[:MOST] if found else None
    return _all_new(path)[:MOST] if touched else None


def _all_new(path):
    text = read(path)
    if '\ufffd' in text:
        return ''       # a picture, a film, a sound
    return '\n'.join('+' + line for line in text.rstrip('\n').split('\n'))


def _in_git(production):
    return bool(shutil.which('git')) and _git(production, 'rev-parse', '--is-inside-work-tree').strip() == 'true'


def _git(production, *words):
    done = subprocess.run(['git', '-C', str(production.top), *words], capture_output=True, text=True, encoding='utf-8', errors='replace')
    return done.stdout

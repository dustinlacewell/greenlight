"""Reading and writing pages so that two agents can work at the same moment. Knows nothing of a production."""
import contextlib
import hashlib
import os
import shutil
import sys
import threading
import time
from pathlib import Path
from typing import Callable, NamedTuple

from greenlight import lock as locks


class Refusal(Exception):
    """The command says no, in a sentence the caller can act on."""


def read(path):
    """The page as text, or '' when there is none. Accepts a byte order mark and Windows line ends."""
    path = Path(path)
    if path.is_dir():
        return ''
    try:
        text = _patiently(lambda: path.read_text(encoding='utf-8-sig', errors='replace'))
    except (FileNotFoundError, NotADirectoryError):
        return ''
    return text.replace('\r\n', '\n')


def write(path, text):
    """Whole or not at all: nobody ever reads half a page."""
    _whole(path, lambda half: half.write_text(text, encoding='utf-8', newline='\n'))


def copy(source, path):
    """A file as it is, whole or not at all."""
    _whole(path, lambda half: shutil.copyfile(source, half))


def _whole(path, fill):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    half = path.with_name(f'{path.name}.{os.getpid()}.{threading.get_ident()}.half')
    try:
        fill(half)
        _patiently(lambda: os.replace(half, path))
    except BaseException:
        half.unlink(missing_ok=True)
        raise


def _patiently(act, patience=5):
    """Windows refuses to read, replace or delete a file at the moment somebody else has it in hand: try for a moment."""
    end = time.time() + patience
    while True:
        try:
            return act()
        except PermissionError:
            if time.time() > end:
                raise
            time.sleep(.02)


def append_line(path, line):
    """Adds to the end of a page, whole, while others do the same; a missing line end is put there. No lock is needed."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (line if line.endswith('\n') else line + '\n').encode('utf-8')
    if _patiently(lambda: _cut_off(path)):
        data = b'\n' + data
    _patiently(lambda: _append(path, data))


def _cut_off(path):
    """Does the page end in the middle of a line?"""
    try:
        with open(path, 'rb') as page:
            if not page.seek(0, os.SEEK_END):
                return False
            page.seek(-1, os.SEEK_END)
            return page.read(1) != b'\n'
    except FileNotFoundError:
        return False


if os.name == 'nt':
    import _winapi

    FILE_APPEND_DATA, SHARED_WITH_ALL, OPEN_OR_MAKE, NORMAL = 4, 7, 4, 0x80

    def _append(path, data):
        """O_APPEND looks for the end and then writes, in two steps, and loses lines when many write. A file opened
        only for appending is placed at its end by Windows itself, in one step."""
        handle = _winapi.CreateFile(str(path), FILE_APPEND_DATA, SHARED_WITH_ALL, 0, OPEN_OR_MAKE, NORMAL, 0)
        try:
            _winapi.WriteFile(handle, data)
        finally:
            _winapi.CloseHandle(handle)
else:
    def _append(path, data):
        handle = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
        try:
            os.write(handle, data)
        finally:
            os.close(handle)


@contextlib.contextmanager
def alone(path, patience=15, now=time.time, pause=time.sleep):
    """One writer at a time for a page."""
    lock = Path(f'{path}.lock')
    lock.parent.mkdir(parents=True, exist_ok=True)
    end = now() + patience
    while not (token := locks.take(lock, now)):
        if now() > end:
            raise Refusal(f'{lock.name} is held by somebody else. Try again in a minute.')
        pause(.05)
    try:
        yield
    finally:
        locks.let_go(lock, token)


class Format(NamedTuple):
    """What a page says, and how it is written. Both pure; `parse('')` is the empty page."""
    parse: Callable
    print: Callable


TEXT = Format(str, str)


def rows_of(path, parse):
    """A page that is not there is empty. One that is there and cannot be read is never taken for an empty one."""
    path = Path(path)
    why = 'a page cannot be read, so nothing was changed'
    try:
        text = _patiently(lambda: path.read_text(encoding='utf-8-sig'))
    except FileNotFoundError:
        text = ''
    except (OSError, UnicodeError) as fault:
        raise Refusal(f'{why}: {path}') from fault
    try:
        return parse(text.replace('\r\n', '\n'))
    except Exception as fault:
        said = str(fault).rstrip('.') if isinstance(fault, Refusal) else why
        raise Refusal(f'{said}: {path}') from fault


def change_page(path, format, change, **waits):
    """Read a page, change what it says, write it back, with nobody in between. `change` gives back what shall stand
    there; the very thing it was given: nothing is written. The site's twin: `changePage` in site/server/store/."""
    with alone(path, **waits):
        rows = rows_of(path, format.parse)
        changed = change(rows)
        if changed is not rows:
            write(path, format.print(changed))
    return changed


def mark(path):
    """The first 12 signs of the SHA-1 of the file's bytes: the same thing has the same mark, wherever it lies."""
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()[:12]


def mark_of_words(path):
    """Like `mark`, but a text keeps its mark when its line ends change: git does that to files on its own."""
    data = Path(path).read_bytes()
    return mark(path) if b'\0' in data[:8000] else hashlib.sha1(data.replace(b'\r\n', b'\n')).hexdigest()[:12]


def mtime(path):
    path = Path(path)
    return path.stat().st_mtime if path.exists() else 0


def speak_utf8():
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        with contextlib.suppress(AttributeError, ValueError):
            stream.reconfigure(encoding='utf-8')

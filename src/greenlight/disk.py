"""Reading and writing pages so that two agents can work at the same moment. Knows nothing of a production."""
import contextlib
import hashlib
import os
import sys
import time
from pathlib import Path

LOCK_IS_DEAD = 60  # seconds; the site keeps to the same number (docs/formats/page-heads.md)


class Refusal(Exception):
    """The command says no, in a sentence the caller can act on."""


def read(path):
    """The page as text, or '' when there is none. Accepts a byte order mark and Windows line ends."""
    path = Path(path)
    if not path.is_file():
        return ''
    return path.read_text(encoding='utf-8-sig', errors='replace').replace('\r\n', '\n')


def write(path, text):
    """Whole or not at all: nobody ever reads half a page."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    half = path.with_name(f'{path.name}.{os.getpid()}.half')
    half.write_text(text, encoding='utf-8', newline='\n')
    _move(half, path)


def _move(half, path, patience=5):
    """Windows refuses to replace a file while somebody reads it, so try for a moment."""
    end = time.time() + patience
    while True:
        try:
            return os.replace(half, path)
        except PermissionError:
            if time.time() > end:
                half.unlink(missing_ok=True)
                raise
            time.sleep(.02)


def append_line(path, line):
    """Adds to the end of a page, whole, while others do the same; a missing line end is put there. No lock is needed."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    _at_the_end(path, (line if line.endswith('\n') else line + '\n').encode('utf-8'))


def _at_the_end(path, data, patience=5):
    """Windows refuses while somebody puts a new page in the place of this one, so try for a moment."""
    end = time.time() + patience
    while True:
        try:
            return _append(path, data)
        except PermissionError:
            if time.time() > end:
                raise
            time.sleep(.02)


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
def alone(path, patience=15):
    """One writer at a time for a page that is read in order to be rewritten."""
    lock = Path(f'{path}.lock')
    lock.parent.mkdir(parents=True, exist_ok=True)
    end = time.time() + patience
    while not _take(lock):
        if time.time() > end:
            raise Refusal(f'{lock.name} is held by somebody else. Try again in a minute.')
        time.sleep(.05)
    try:
        yield
    finally:
        with contextlib.suppress(OSError):
            lock.unlink()


def _take(lock):
    try:
        os.close(os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
        return True
    except (FileExistsError, PermissionError):
        with contextlib.suppress(OSError):
            if time.time() - lock.stat().st_mtime > LOCK_IS_DEAD:
                lock.unlink()
        return False


def rewrite(path, change):
    """Read a page, change its text, write it back, with nobody in between."""
    with alone(path):
        text = change(read(path))
        write(path, text)
    return text


def mark(path):
    """The first 12 signs of the SHA-1 of the file's bytes: the same thing has the same mark, wherever it lies."""
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()[:12]


def mtime(path):
    path = Path(path)
    return path.stat().st_mtime if path.exists() else 0


def speak_utf8():
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        with contextlib.suppress(AttributeError, ValueError):
            stream.reconfigure(encoding='utf-8')

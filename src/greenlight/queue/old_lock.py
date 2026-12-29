"""An older lock that programs outside the line still take: a folder or a file that is there while somebody works.
`queue.old_lock` in greenlight.json names it.

While somebody else has it, we wait. While we have our turn, we put ours there, so that they wait for us. Ours is known by its
number on the disk, and that number is written down BEFORE it is put in place: whatever dies in between, nobody ever takes away
a lock of somebody else, and nobody has to guess."""
import contextlib
import os
import time
from pathlib import Path


class OldLock:
    def __init__(self, path):
        self.path = Path(path)

    def number(self):
        """What lies there now, or None"""
        return _number(self.path)

    def put(self, name, write_down):
        """True: ours lies there. A link to a file made ready beside it is one step, and is refused when anything is there already
        (docs.python.org/3/library/os.html, os.link), a folder as well as a file."""
        if self.number():
            return False
        ready = self._ready(name)
        ready.parent.mkdir(parents=True, exist_ok=True)
        ready.write_text(f'{name}\n', encoding='utf-8')
        try:
            write_down(_number(ready))
            os.link(ready, self.path)
            return True
        except FileExistsError:
            return False      # somebody was quicker
        finally:
            _remove(ready)

    def take_away(self, name, number):
        """Only ours, and what was made ready for it"""
        _remove(self._ready(name))
        if number and self.number() == number:
            _remove(self.path)

    def _ready(self, name):
        return self.path.with_name(f'{self.path.name}.{name}.ready')


    def is_from_before_the_start(self):
        """Is it older than the last start of this computer? Then whoever made it is gone, though only a person may say so"""
        started = _started()
        try:
            return bool(started) and os.stat(self.path).st_ctime < started
        except OSError:
            return False


class NoOldLock:
    """For a line that has nobody outside"""
    path = None

    def number(self):
        return None

    def put(self, name, write_down):
        return True

    def take_away(self, name, number):
        pass


def _started():
    """When this computer was started, or None. The tick count goes on in sleep, and is 0 at the start
    (learn.microsoft.com/windows/win32/api/sysinfoapi/nf-sysinfoapi-gettickcount64)."""
    if os.name == 'nt':
        import ctypes
        ctypes.windll.kernel32.GetTickCount64.restype = ctypes.c_ulonglong
        return time.time() - ctypes.windll.kernel32.GetTickCount64() / 1000
    return time.time() - time.clock_gettime(time.CLOCK_BOOTTIME) if hasattr(time, 'CLOCK_BOOTTIME') else None


def _number(path):
    try:
        return str(os.stat(path).st_ino)      # a string: it may have 128 bits, too many for some readers of JSON
    except FileNotFoundError:
        return None


def _remove(path):
    with contextlib.suppress(OSError):
        path.unlink()

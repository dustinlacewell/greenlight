"""A lock on a file that lives as long as any program has the file open: the one that took it, and every program it was
handed on to. However they end, the system closes their files, and then the lock is gone. One interface, two systems.

Windows: the file is open for writing and shares only reading, so nobody else can open it for writing. "The sharing options
for each open handle remain in effect until that handle is closed, regardless of process context", and an inherited handle
"refers to the same object as the original handle".
    learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-createfilew
    learn.microsoft.com/windows/win32/sysinfo/handle-inheritance
Elsewhere: flock(2) belongs to the open file and goes on to a child that is given it; it ends when all copies are closed.
    man7.org/linux/man-pages/man2/flock.2.html"""
import os
from pathlib import Path

if os.name == 'nt':
    import _winapi
    import msvcrt

    READ_AND_WRITE, SHARE_READING, SHARE_ALL, OPEN_OR_MAKE, ONLY_OPEN, NORMAL = 0xC0000000, 1, 7, 4, 3, 0x80
    NOT_THERE, SOMEBODY_HAS_IT = (2, 3), 32

    def _open_alone(path):
        """The file, open and locked, or None when somebody has it"""
        try:
            handle = _winapi.CreateFile(str(path), READ_AND_WRITE, SHARE_READING, 0, OPEN_OR_MAKE, NORMAL, 0)
        except OSError as no:
            if no.winerror == SOMEBODY_HAS_IT:
                return None
            raise
        return open(msvcrt.open_osfhandle(handle, os.O_BINARY), 'r+b', buffering=0)

    def _is_free(path):
        """Looks without taking: we share everything, so we refuse nobody who only reads. Whatever we may not open counts as held."""
        try:
            _winapi.CloseHandle(_winapi.CreateFile(str(path), READ_AND_WRITE, SHARE_ALL, 0, ONLY_OPEN, NORMAL, 0))
        except OSError as no:
            return no.winerror in NOT_THERE
        return True
else:
    import fcntl

    def _open_alone(path):
        f = open(os.open(path, os.O_RDWR | os.O_CREAT, 0o644), 'r+b', buffering=0)
        try:
            fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            f.close()
            return None
        return f

    def _is_free(path):
        try:
            f = open(path, 'rb')
        except FileNotFoundError:
            return True
        with f:
            try:
                fcntl.flock(f.fileno(), fcntl.LOCK_SH | fcntl.LOCK_NB)
            except OSError:
                return False
        return True


class FileLock:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.f = None

    def take(self):
        """True: it is ours now. False: somebody else has it."""
        self.f = self.f or _open_alone(self.path)
        return self.f is not None

    def write(self, text):
        """What others may read about the holder. In one step, so that nobody reads half of it: spaces cover what was longer."""
        self.f.seek(0)
        self.f.write(text.encode('utf-8').ljust(os.fstat(self.f.fileno()).st_size))

    def close(self):
        if self.f:
            self.f.close()
            self.f = None


def is_held(path):
    """Does a living program hold this file?"""
    return not _is_free(path)

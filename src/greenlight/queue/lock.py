"""A lock on an open file that dies with the program that holds it, however it ends. One interface, two systems."""
import os

FAR = 1 << 20     # Windows locks bytes and keeps others from reading them, so we lock one beyond the text

if os.name == 'nt':
    import msvcrt

    def _take(f):
        f.seek(FAR)
        msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)

    def _leave(f):
        f.seek(FAR)
        msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
else:
    import fcntl

    def _take(f):
        fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)

    def _leave(f):
        fcntl.flock(f.fileno(), fcntl.LOCK_UN)


class FileLock:
    def __init__(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        self.f = open(path, 'a+b', buffering=0)
        self.held = False

    def take(self):
        """True: it is ours now. False: somebody else has it."""
        if not self.held:
            try:
                _take(self.f)
                self.held = True
            except OSError:
                return False
        return True

    def write(self, text):
        """What others may read about the holder"""
        self.f.seek(0)
        self.f.truncate()
        self.f.write(text.encode('utf-8'))

    def leave(self):
        if self.held:
            _leave(self.f)
            self.held = False

    def close(self):
        self.leave()
        self.f.close()


def is_held(path):
    """Does a living program hold this file?"""
    if not path.exists():
        return False
    try:
        lock = FileLock(path)
    except OSError:
        return True
    free = lock.take()
    lock.close()
    return not free

"""Places in a line: one small file for each program, locked by it, so that it counts exactly as long as the program lives."""
import contextlib
import itertools
import json
import os
import time

from greenlight.disk import read
from greenlight.queue.lock import FileLock, is_held

JUST_BORN = 0 if os.name == 'nt' else 5      # seconds in which a file may lie there and not be locked yet; Windows does both in one step
_count = itertools.count()


def new_ticket(folder):
    """The lock of a new file with a name nobody else has. The names stand in the order of coming."""
    ticket = FileLock(folder / f'{time.time_ns():020d}-{os.getpid()}-{next(_count)}.json')
    while not ticket.take():      # somebody looked at it in the moment between making and locking it
        pass
    return ticket


def drop(ticket):
    ticket.close()
    with contextlib.suppress(OSError):
        ticket.path.unlink()


def living(folder):
    """What the living have written into theirs, and its name as `ticket`; those of the dead are cleared away"""
    out = []
    for path in sorted(folder.glob('*.json')):
        with contextlib.suppress(ValueError, OSError):
            if is_held(path):
                out.append({**json.loads(read(path)), 'ticket': path.name})
            elif time.time() - path.stat().st_mtime >= JUST_BORN:
                path.unlink()
    return out

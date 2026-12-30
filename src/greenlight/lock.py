"""`PAGE.lock`: who makes the file holds it and writes a token into it, and only its holder takes it away
(docs/formats/page-heads.md). The site's twin: site/server/store/lock.ts."""
import contextlib
import os
import time
import uuid

DEAD = 60  # seconds: a lock as old as this belongs to a program that is gone


def take(lock, now=time.time):
    """Your token, or None"""
    token = f'{os.getpid()} {uuid.uuid4().hex}'
    if _make(lock, token):
        return token
    _clear_the_dead(lock, now)
    return None


def let_go(lock, token):
    """False: it was yours no longer. You were too slow, and somebody else has it now."""
    with contextlib.suppress(OSError, ValueError):
        if _patiently(lambda: lock.read_text(encoding='utf-8')) == token:
            _gone(lock)
            return True
    return False


def _make(path, words):
    try:
        with open(path, 'x', encoding='utf-8') as page:
            page.write(words)
        return True
    except (FileExistsError, PermissionError):
        return False


def _dead(path, now):
    try:
        return now() - path.stat().st_mtime > DEAD
    except OSError:
        return False


def _clear_the_dead(lock, now):
    """Only who holds `.clearing` may take a dead lock away, and looks again first: it may be a new one by now."""
    if not _dead(lock, now):
        return
    clearing = lock.with_name(lock.name + '.clearing')
    if _make(clearing, ''):
        try:
            if _dead(lock, now):
                _gone(lock)
        finally:
            _gone(clearing)
    elif _dead(clearing, now):
        _gone(clearing)  # who fell while clearing would shut everybody out for good


def _gone(path):
    """What can't be taken away now stays, and is dead in a minute."""
    with contextlib.suppress(OSError):
        _patiently(lambda: path.unlink(missing_ok=True))


def _patiently(act):
    """Windows: somebody is reading it at this moment."""
    for _ in range(50):
        try:
            return act()
        except PermissionError:
            time.sleep(.02)
    return act()

"""One at a time at something there is only one of: the graphics card, an editor, a build.

A program in Python can take its own turns and hold the card only while it draws:

    from greenlight.queue.line import line
    with line().turn('boat-motion', 'frame 1 to 40') as turn:
        ...
        if turn.wanted(): ...     # somebody has waited long enough: save, and leave the turn"""
import contextlib
import json
import os
import time

from greenlight.core import order
from greenlight.disk import append_line, read
from greenlight.queue.lock import FileLock, is_held

HOLDS = 'GREENLIGHT_HOLDS'      # set for what runs inside a turn, so that it does not wait for itself
LOOK_EVERY = .25
LOG_KEPT = 400
JUST_BORN = 5       # seconds in which a ticket may be written and not locked yet


def line(name='card'):
    """The line of the production we stand in"""
    from greenlight.production import find
    production = find()
    return Line(production.own_cache / 'queue' / name)


class Line:
    def __init__(self, folder, clock=time.time):
        self.folder, self.clock = folder, clock
        self.tickets, self.holder, self.log = folder / 'tickets', folder / 'holder', folder / 'log.txt'

    # ---- what stands on the disk
    def turns(self):
        """[(who, what, seconds)] of the finished turns, newest last"""
        return [(t['who'], t['what'], t['held']) for t in self.logged()]

    def logged(self):
        return [json.loads(row) for row in read(self.log).split('\n')[-LOG_KEPT:] if row]

    def waiting(self, mine=None):
        """Tickets of living programs. A ticket whose program is gone is cleared away."""
        out = []
        for path in sorted(self.tickets.glob('*.json')):
            if mine and path == mine.path or is_held(path):
                with contextlib.suppress(ValueError, OSError):
                    out.append({**json.loads(read(path)), 'ticket': path.name})
            else:
                with contextlib.suppress(OSError):
                    if time.time() - path.stat().st_mtime > JUST_BORN:
                        path.unlink()
        return order.line(out, self.clock())

    def holding(self):
        """{who, what, since} of the program at work, or None"""
        if not is_held(self.holder):
            return None
        with contextlib.suppress(ValueError):
            return json.loads(read(self.holder))
        return dict(who='somebody', what='', since=self.clock())

    # ---- a turn
    @contextlib.contextmanager
    def turn(self, who, what, behind=False, say=lambda words: None):
        if os.environ.get(HOLDS) == str(self.folder):
            yield Turn(self, None, dict(since=self.clock(), behind=behind))
            return
        lock, mine = self._wait(who, what, behind, say)
        os.environ[HOLDS] = str(self.folder)
        try:
            yield Turn(self, lock, mine)
        finally:
            del os.environ[HOLDS]
            held = self.clock() - mine['since']
            append_line(self.log, json.dumps(dict(who=who, what=what, began=round(mine['since']), waited=round(mine['since'] - mine['came'], 1), held=round(held, 1))) + '\n')
            lock.close()

    def _wait(self, who, what, behind, say):
        came = self.clock()
        mine = dict(who=who, what=what, came=came, guess=order.guess(self.turns(), who, what), behind=behind)
        ticket = FileLock(self.tickets / f'{time.time_ns():020d}-{os.getpid()}.json')
        ticket.take()
        ticket.write(json.dumps(mine))
        lock, said = FileLock(self.holder), None
        try:
            while True:
                ahead = [t['ticket'] for t in self.waiting(ticket)]
                place = ahead.index(ticket.path.name) if ticket.path.name in ahead else 0
                if place == 0 and lock.take():
                    mine['since'] = self.clock()
                    lock.write(json.dumps(mine))
                    return lock, mine
                if place != said:
                    say(f'waiting, {place} before us in the line')
                    said = place
                time.sleep(LOOK_EVERY)
        except BaseException:
            lock.close()
            raise
        finally:
            ticket.close()
            with contextlib.suppress(OSError):
                ticket.path.unlink()


class Turn:
    def __init__(self, line_, lock, mine):
        self.line, self.lock, self.mine = line_, lock, mine

    def wanted(self):
        """Is it time to save and let somebody else in?"""
        return self.lock is not None and order.should_give(self.line.clock() - self.mine['since'], self.mine['behind'], self.line.waiting())


class Seats:
    """At most so many programs loaded at once, or the memory runs out. A seat is freed when its program ends."""

    def __init__(self, folder, count):
        self.folder, self.count = folder, count

    @contextlib.contextmanager
    def sit(self, say=lambda words: None):
        said = False
        while True:
            for k in range(self.count):
                seat = FileLock(self.folder / f'seat-{k}')
                if seat.take():
                    try:
                        yield k
                    finally:
                        seat.close()
                    return
                seat.close()
            if not said:
                say(f'waiting for one of {self.count} seats')
                said = True
            time.sleep(LOOK_EVERY)

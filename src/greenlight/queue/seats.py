"""At most so many programs loaded at once, or the memory runs out. A seat is free again when its program has ended.

First come, first seated. The last seat is kept for turns whose maker says they take 30 seconds at most, and those don't stand
in the line for seats: a short turn would otherwise wait a quarter of an hour behind programs that only stand ready."""
import contextlib
import os
import time

from greenlight.core import order
from greenlight.queue.line import HOLDS, LOOK_EVERY
from greenlight.queue.lock import FileLock
from greenlight.queue.tickets import drop, living, new_ticket

SITS = 'GREENLIGHT_SEAT'      # set for what runs on a seat, so that a program and those it starts take one together


def open_seats(count, short, first):
    """The seats one may try now"""
    if short:
        return range(count)
    return range(max(1, count - 1)) if first else range(0)


class Seats:
    def __init__(self, folder, count, sleep=time.sleep):
        self.folder, self.count, self.sleep = folder, max(1, count), sleep
        self.line = folder / 'waiting-for-a-seat'

    @contextlib.contextmanager
    def sit(self, say=lambda words: None, said=None):
        """Yields the lock of the seat, to be handed on to the program. None when the program that started us has one, or when we are
        inside a turn: whoever holds the card must never wait for a seat, since those who sit may be waiting for the card"""
        if os.environ.get(SITS) == str(self.folder) or os.environ.get(HOLDS):
            yield None
            return
        seat = self._wait(say, 0 < (order.word(said) or 0) <= order.SHORT)
        os.environ[SITS] = str(self.folder)
        try:
            yield seat
        finally:
            del os.environ[SITS]
            seat.close()

    def _wait(self, say, short):
        ticket, told = new_ticket(self.line), False
        ticket.write('{}')
        try:
            while True:
                first = [t['ticket'] for t in living(self.line)][:1] == [ticket.path.name]
                for k in open_seats(self.count, short, first):
                    seat = FileLock(self.folder / f'seat-{k}')
                    if seat.take():
                        return seat
                if not told:
                    say(f'waiting for one of {self.count} seats')
                    told = True
                self.sleep(LOOK_EVERY)
        finally:
            drop(ticket)

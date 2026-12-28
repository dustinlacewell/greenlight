"""Leaves a part of the graphics card to the person at the screen. For renderers written in Python.

    share = Share(25)
    for picture in pictures:
        with share.work(): draw(picture)      # then the card rests for its part, while somebody is there

Whether somebody is there we can only tell on Windows, by WHEN mouse or keyboard were last touched, never by what.
Elsewhere, and whenever we can't find out, somebody is there."""
import contextlib
import os
import time

QUIET = 600.          # seconds without a touch after which nobody is there
LONGEST = 1.          # seconds of rest in one go


def rest_after(worked, per_cent):
    """Seconds to lie idle after so many seconds of work"""
    part = min(80, max(0, per_cent)) / 100
    return min(LONGEST, worked * part / (1 - part))


def untouched():
    """Seconds since mouse or keyboard were touched; 0 when we can't know"""
    if os.name != 'nt':
        return 0.
    import ctypes

    class Info(ctypes.Structure):
        _fields_ = [('size', ctypes.c_uint), ('tick', ctypes.c_uint)]
    info = Info(ctypes.sizeof(Info), 0)
    if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(info)):
        return 0.
    return ((ctypes.windll.kernel32.GetTickCount() - info.tick) & 0xffffffff) / 1000


class Share:
    def __init__(self, per_cent, untouched=untouched, clock=time.perf_counter, sleep=time.sleep):
        self.per_cent, self.untouched, self.clock, self.sleep = per_cent, untouched, clock, sleep

    @contextlib.contextmanager
    def work(self):
        start = self.clock()
        yield
        if self.per_cent and self.untouched() < QUIET:
            self.sleep(rest_after(self.clock() - start, self.per_cent))

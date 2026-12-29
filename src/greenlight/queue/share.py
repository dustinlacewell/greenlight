"""Leaves a part of the graphics card to the person at the screen. For renderers written in Python.

    share = Share()                       # queue.share in greenlight.json, read again every second, also while we render
    for picture in pictures:
        with share.work(): draw(picture)  # then the card rests for its part, while somebody is there

A renderer that launches many small things calls `share.rest(settle)` after each launch; settle() waits until the card has
done it. This helps only if one launch is short: under .03 seconds.

The card runs at full speed when nobody has touched mouse or keyboard for ten minutes, no sound is played and the card is
under 80 degrees. The rest is back about a second after a touch. That we can only tell on Windows; elsewhere, and whenever
we can't find out, somebody is there."""
import contextlib
import time

from greenlight.core.resting import WORTH_A_REST, Presence, rest_after
from greenlight.disk import Refusal
from greenlight.queue.senses import Heat, Loudspeaker, untouched

LOOK_EVERY = 1.
AT_MOST_AHEAD = 4     # launches at full speed before we wait for the card, so that the rest can be back at once


def of_the_production():
    """Asks greenlight.json anew each time. While somebody is writing it, the last answer holds."""
    from greenlight.production import DEFAULTS, find
    last = DEFAULTS['queue']['share']

    def ask():
        nonlocal last
        with contextlib.suppress(Refusal, OSError):
            last = find().settings['queue']['share']
        return last
    return ask


class Share:
    def __init__(self, per_cent=None, presence=None, clock=time.perf_counter, sleep=time.sleep):
        """per_cent: a number, or something to call that gives one"""
        given = of_the_production() if per_cent is None else per_cent
        self.per_cent = given if callable(given) else lambda: given
        self.presence = presence or Presence(untouched, Loudspeaker(), Heat())
        self.clock, self.sleep = clock, sleep
        self.looked, self.now_free, self.worked, self.ahead = None, 0, 0., 0

    def free(self):
        """Per cent of the card that is the screen's at this moment"""
        now = self.clock()
        if self.looked is None or now - self.looked > LOOK_EVERY:
            self.looked, per_cent = now, self.per_cent()
            self.now_free = per_cent if per_cent and self.presence.somebody(now) else 0
        return self.now_free

    @contextlib.contextmanager
    def work(self):
        start = self.clock()
        yield
        self._rest_for(self.clock() - start)

    def rest(self, settle):
        if self.free():
            start = self.clock()
            settle()
            self._rest_for(self.clock() - start)
            return
        self.worked, self.ahead = 0., self.ahead + 1
        if self.ahead % AT_MOST_AHEAD == 0:
            settle()

    def _rest_for(self, worked):
        free = self.free()
        self.worked = self.worked + worked if free else 0.
        if self.worked > WORTH_A_REST:
            self.sleep(rest_after(self.worked, free))
            self.worked = 0.


if __name__ == '__main__':
    print(f'last touch {untouched():.0f} s ago; loudspeaker {Loudspeaker()():.5f}; card {Heat()()} degrees')

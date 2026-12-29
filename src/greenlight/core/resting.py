"""How long the graphics card lies idle so that the person at the screen has some of it. Plain sums; what is seen and heard is handed in."""
import math

QUIET = 600.          # seconds without a touch after which nobody is there
STILL_A_FILM = 60.    # a quiet moment in a film is still a film
HOT = 80              # degrees: from here the card gets its rest, whoever is there
COOL_FOR = 120.
LOUD = 1e-4           # of the loudspeaker, 0 to 1
LONGEST = 1.          # seconds of rest in one go
WORTH_A_REST = .012   # seconds of work before we rest at all: shorter sleeps are not kept by the system
MOST = 80             # per cent


def rest_after(worked, per_cent):
    """Seconds to lie idle after so many seconds of work"""
    part = min(MOST, max(0, per_cent)) / 100
    return min(LONGEST, worked * part / (1 - part))


class Presence:
    """Is somebody at the computer? Only when we KNOW that nobody is there, and the card is cool, the answer is no.
    untouched() -> seconds since the last touch; loudness() -> 0 to 1; heat() -> degrees. Whatever fails counts as: somebody is there."""

    def __init__(self, untouched, loudness, heat):
        self.untouched, self.loudness, self.heat = untouched, loudness, heat
        self.heard, self.hot_until = -math.inf, -math.inf

    def somebody(self, now):
        try:
            if self.untouched() < QUIET:
                return True
            if self.loudness() > LOUD:
                self.heard = now
            if self.heat() >= HOT:
                self.hot_until = now + COOL_FOR
            return now - self.heard < STILL_A_FILM or now < self.hot_until
        except Exception:
            return True

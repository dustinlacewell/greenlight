"""Who comes next at something there is only one of. Plain sums on plain data: no files, no clock."""
import re

PATIENCE = 600.      # who has waited this long goes first, however long the job
UNKNOWN = 45.        # seconds we guess for a job nobody has run before
SHORT = 30.
GIVE_AFTER = 120.


def kind(who, what):
    """One name for all jobs of one sort: numbers do not count"""
    return who + ' | ' + re.sub(r'\d[\d.:-]*', '#', what).strip()


def middle(values):
    return sorted(values)[len(values) // 2]


def guess(turns, who, what):
    """How long this job will hold: as its last seven turns did, else as its owner's did. turns: [(who, what, seconds)]"""
    same = [s for w, x, s in turns if kind(w, x) == kind(who, what)][-7:]
    own = [s for w, _, s in turns if w == who][-7:]
    return max(3., middle(same or own)) if same or own else UNKNOWN


def urgency(ticket, now):
    """Short before long, but waiting counts"""
    return 1 + (now - ticket['came']) / max(3., ticket['guess'])


def line(tickets, now):
    """The tickets in the order of their turns. A ticket: {who, what, came, guess, behind}; `behind` gives way to all others"""
    def rank(t):
        waited = now - t['came']
        if t.get('behind'):
            return 2, t['came'], 0
        return (0, t['came'], 0) if waited > PATIENCE else (1, -urgency(t, now), t['came'])
    return sorted(tickets, key=rank)


def should_give(held, behind, waiting):
    """May the holder go on after `held` seconds? For programs that can pause between two pictures."""
    front = [t for t in waiting if not t.get('behind')]
    if not front:
        return False
    return behind or held >= GIVE_AFTER or held >= SHORT and any(t['guess'] <= SHORT for t in front)

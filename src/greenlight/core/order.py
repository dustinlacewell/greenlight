"""Who comes next at something there is only one of. Plain sums on plain data: no files, no clock."""
import re

PATIENCE = 600.      # who has waited this long goes first, however long the job
UNKNOWN = 45.        # seconds we guess for a job nobody has run before
SHORT = 30.
GIVE_AFTER = 120.
BEHIND_FOR = 1200.   # so long one job that gives way to all may go on while only others of its kind wait
WORD_AT_MOST = 600.  # a maker's own word for the length of a turn counts up to here
WORD_AT_LEAST = 3.   # nobody can promise less than three seconds
TURNS_WITHOUT_TRUST = 7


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


def word(text):
    """The seconds a maker says their turn will take, or None: nothing said, or nothing that makes sense"""
    try:
        seconds = float(text)
    except (TypeError, ValueError):
        return None
    return seconds if 0 < seconds <= WORD_AT_MOST else None


def broken(said, held):
    """Held three times as long as the maker said"""
    return bool(said) and held > 3 * max(said, WORD_AT_LEAST)


def trusted(log, who):
    """Does this maker's word count? Not for the seven turns after one that was broken. log: [{who, broken}], newest last"""
    own = [bool(t.get('broken')) for t in log if t['who'] == who]
    return not any(own[-TURNS_WITHOUT_TRUST:])


def urgency(ticket, now):
    """Short before long, but waiting counts"""
    return 1 + (now - ticket['came']) / max(3., ticket['guess'])


def line(tickets, now):
    """The tickets in the order of their turns. A ticket: {who, what, came, guess, behind, ticket, gave}.
    `behind` gives way to all others. `gave` names the tickets it has just stood aside for: it comes after those."""
    front = {t.get('ticket') for t in tickets if not t.get('behind')}

    def rank(t):
        waited = now - t['came']
        if t.get('behind'):
            return 2, 0, t['came'], 0
        stood_aside = 1 if front & set(t.get('gave') or ()) else 0
        return (stood_aside, 0, t['came'], 0) if waited > PATIENCE else (stood_aside, 1, -urgency(t, now), t['came'])
    return sorted(tickets, key=rank)


def should_give(held, behind, waiting, said=None, after=GIVE_AFTER):
    """Must the holder let others in after `held` seconds? For programs that can pause between two pictures.
    said: the maker's own word for the length of this turn. after: seconds a turn may last while somebody waits"""
    front = [t for t in waiting if not t.get('behind')]
    if not front:
        return behind and bool(waiting) and held >= BEHIND_FOR
    if behind or broken(said, held) or held >= after:
        return True
    return after <= GIVE_AFTER and held >= SHORT and any(t['guess'] <= SHORT for t in front)

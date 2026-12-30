"""How much of a budget should be used by now: the week's, and that of the five hours that run (docs/formats/pace.md)."""
from datetime import timedelta

BAND = 5
MUCH = 80     # per cent of the five hours; the site wakes the director at the same number
WEEK, FIVE = timedelta(days=7), timedelta(hours=5)
OLD = timedelta(minutes=20)     # an allowance older than that says nothing of now
TOO_EARLY = timedelta(minutes=20)     # before that the first few steps would speak for five hours


def line(starts, ends, aim, now, begins=0):
    """Per cent that should be used at this moment: a straight way from where the count began to the aim."""
    share = (now - starts).total_seconds() / max(1, (ends - starts).total_seconds())
    return begins + (aim - begins) * min(1, max(0, share))


def follows(used, wanted):
    if used > wanted + BAND:
        return 'over: begin nothing new, finish what runs'
    if used < wanted - BAND:
        return 'under: begin the next thing that is wanted anyway'
    return 'on the line'


def short(used, resets, now):
    """The five hours are nearly used up, and will be before they are reset"""
    return used >= MUCH and full(used, resets, now) is not None


def full(used, resets, now, length=FIVE):
    """When all is used at the pace so far, if that comes before the reset; else None. `now`, if nothing is left."""
    gone = now - (resets - length)
    if used >= 100:
        return now
    if used <= 0 or gone < TOO_EARLY:
        return None
    at = now + gone * ((100 - used) / used)
    return at if at < resets else None


def clock(then, now):
    """21:10, or Mon 8 March 09:00 where it is another day"""
    return f'{then:%H:%M}' if then.date() == now.date() else f'{then:%a} {then.day} {then:%B %H:%M}'


def said(title, used, resets, now, length, wanted=None):
    """One plain line: what is used, where an even pace stands, when it is reset, and when all will be used."""
    even = line(resets - length, resets, 100, now) if wanted is None else wanted
    words = f'{title}: {used:.0f} % used, an even pace stands at {even:.0f} %, resets {clock(resets, now)}'
    if length == FIVE and (at := full(used, resets, now)):
        words += '; nothing is left before the reset' if at == now else f'; full at about {clock(at, now)}, before the reset'
    return words

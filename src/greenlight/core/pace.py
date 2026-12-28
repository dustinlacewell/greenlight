"""How much of a week's budget should be used by now (docs/formats/pace.md)."""
BAND = 5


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

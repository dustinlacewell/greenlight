"""A sound in plain words, with times, for somebody who cannot hear it: how loud, how high, and where it strikes. Pure."""
LOUDNESS = ((-58, 'silence'), (-44, 'very quiet'), (-32, 'quiet'), (-20, 'middling loud'), (99, 'loud'))
BLOW, HEARD = 9, -34      # dB above the last third of a second; quieter ones are not counted
MANY = 14


def clock(seconds):
    return f'{int(seconds // 60)}:{seconds % 60:04.1f}'


def how(level, low, high):
    """low and high: the loudness of what lies under 300 Hz and above 2000 Hz"""
    loud = next(word for limit, word in LOUDNESS if level < limit)
    if loud == 'silence':
        return loud
    return loud + (', deep' if low > level - 3 else ', high, like hiss' if high > level - 3 else ', middle pitch')


def in_words(whole, low, high, step):
    """Three lists of loudness in dB, one number every `step` seconds."""
    if not whole or max(whole) < -60:
        return ['No sound.']
    span = max(1, round(max(.5, len(whole) * step / 24) / step))
    parts = []
    for k in range(0, len(whole), span):
        said = how(*(mean(x[k:k + span]) for x in (whole, low, high)))
        if parts and parts[-1][2] == said:
            parts[-1][1] = min(len(whole), k + span)
        else:
            parts.append([k, min(len(whole), k + span), said])
    return [f'{clock(a * step)} to {clock(b * step)}: {said}' for a, b, said in parts] + blows(whole, step)


def blows(whole, step):
    back, found = max(1, round(.3 / step)), []
    for k in range(back, len(whole)):
        if whole[k] > HEARD and whole[k] - sum(whole[k - back:k]) / back > BLOW and (not found or (k * step - found[-1]) > .4):
            found.append(k * step)
    if len(found) > MANY:
        return [f'{len(found)} sudden blows between {clock(found[0])} and {clock(found[-1])}']
    return ['sudden blows at ' + ', '.join(map(clock, found))] if found else []


def mean(levels):
    """Of the power, not of the decibels"""
    from math import log10
    return 10 * log10(sum(10 ** (x / 10) for x in levels) / len(levels) + 1e-12)

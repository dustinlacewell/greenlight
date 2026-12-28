"""What a machine can see in a film, from one number a picture: its mean light, 0 to 1. It knows nothing of beauty."""

DARK = .012          # under this nothing can be seen
LEAP = .10           # the light of the whole picture jumps and stays
FLASH = .10          # how much brighter and darker again counts as a flash
MOST_FLASHES = 3     # in any one second; more can hurt people with photosensitive epilepsy


def dark_seconds(light, fps, shortest=.5):
    """[(from, to)] stretches in which the picture is black"""
    out, start = [], None
    for i, v in enumerate([*light, 1]):
        if v < DARK and start is None:
            start = i
        elif v >= DARK and start is not None:
            if (i - start) / fps >= shortest:
                out.append((start / fps, i / fps))
            start = None
    return out


def leaps(light, fps):
    """Seconds at which the light changes in one step and stays there: a cut, or a fault of the air"""
    k, out = max(2, round(fps / 4)), []
    for i in range(k, len(light) - k):
        before, after = light[i - k:i], light[i:i + k]
        gap = abs(sum(after) / k - sum(before) / k)
        drift = max(max(before) - min(before), max(after) - min(after), .01)
        if gap > LEAP and gap > 3 * drift:
            out.append(i / fps)
    return out


def swings(light):
    """[(picture, how far)] every turn from brighter to darker or back that is large enough to count"""
    out, low, high, way = [], light[0], light[0], 0
    for i, v in enumerate(light):
        low, high = min(low, v), max(high, v)
        if way >= 0 and high - v >= FLASH:
            out.append(i)
            way, low, high = -1, v, v
        elif way <= 0 and v - low >= FLASH:
            out.append(i)
            way, low, high = 1, v, v
    return out


def flashes(light, fps):
    """(most flashes in any one second, the second at which it begins). A flash is up and down again: two swings"""
    turns, most, at = swings(light) if light else [], 0, 0.
    for k, i in enumerate(turns):
        n = sum(1 for j in turns[k:] if j - i < fps)
        if n // 2 > most:
            most, at = n // 2, i / fps
    return most, at


def times(seconds, most=6):
    said = ', '.join(f'{s:.1f}' for s in seconds[:most])
    return said + (f' and {len(seconds) - most} more' if len(seconds) > most else '')

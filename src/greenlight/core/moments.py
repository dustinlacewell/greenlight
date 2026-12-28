"""Which moments of a film somebody must see who cannot see it move. Pure: works on small grey pictures, one `bytes` each."""
STILL = 1.2     # less change than this, of 255: the same picture
PATCH = 2


def apart(a, b, wide):
    """How unlike two pictures are: the whole of them, and the patch that changed most, so that a small event counts."""
    steps = [abs(x - y) for x, y in zip(a, b)]
    patches = {}
    for k, step in enumerate(steps):
        where = (k // wide // PATCH, k % wide // PATCH)
        patches[where] = patches.get(where, 0) + step
    return sum(steps) / len(steps) + .25 * max(patches.values()) / PATCH ** 2


def pick(pictures, most, wide):
    """Half of them by the clock. Then always the picture that is least like its chosen neighbours: a flash cannot slip between two."""
    last = len(pictures) - 1
    half = max(2, min(len(pictures), most // 2))
    chosen = sorted({round(last * k / (half - 1)) for k in range(half)})
    waiting = {}

    def between(a, b):
        found = [(min(apart(pictures[k], pictures[a], wide), apart(pictures[k], pictures[b], wide)), k) for k in range(a + 1, b)]
        if found:
            waiting[a, b] = max(found, key=lambda x: x[0])
    for a, b in zip(chosen, chosen[1:]):
        between(a, b)
    while len(chosen) < most and waiting:
        a, b = max(waiting, key=lambda pair: waiting[pair][0])
        change, k = waiting.pop((a, b))
        if change < STILL:
            break
        chosen.append(k)
        between(a, k)
        between(k, b)
    return sorted(chosen)

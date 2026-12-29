"""When nobody, or not this maker, may start warm: they take ordinary turns then, from their next start."""
from greenlight.disk import read, write

STOPPED = 'warm-start-stopped.txt'


def stop(folder, words):
    """After an error of the driver. The first one stays: what comes after it is often only its echo."""
    if not (folder / STOPPED).exists():
        write(folder / STOPPED, words + '\n')


def why_not(folder, who, ordinary):
    """'' or the reason. ordinary: names of makers from greenlight.json, or `all`"""
    if trouble := read(folder / STOPPED).strip():
        return f'the warm start is stopped for all since an error of the driver: {trouble}. Look, tell the director, then delete {folder / STOPPED}'
    return 'greenlight.json asks for ordinary turns (queue.ordinary)' if {'all', who} & set(ordinary) else ''

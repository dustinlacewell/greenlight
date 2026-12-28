"""Contact sheets: many moments of a film in one picture."""
from pathlib import Path

from greenlight.disk import Refusal
from greenlight.video.ffmpeg import facts, ffmpeg

ACROSS, DOWN = 4, 3


def sheets_of(film, folder, sheets=None):
    """Twelve moments a sheet, in order, no name anywhere. [(file, which times it holds)]"""
    seconds = facts(film)['seconds']
    if not seconds:
        raise Refusal(f'{film}: this has no length, so it is no film.')
    sheets = sheets or min(8, max(3, round(seconds / 7)))
    cells = ACROSS * DOWN
    step = seconds / (cells * sheets)
    Path(folder).mkdir(parents=True, exist_ok=True)
    ffmpeg('-i', film, '-vf', f'fps={1 / step:.6f}:round=up,scale=480:-2,format=yuvj420p,tile={ACROSS}x{DOWN}:padding=6',
           '-frames:v', sheets, f'{Path(folder).as_posix()}/%d.jpg')
    made = sorted(Path(folder).glob('*.jpg'), key=lambda p: int(p.stem))
    return [(p, times(k, step)) for k, p in enumerate(made)]


def times(sheet, step):
    first = sheet * ACROSS * DOWN * step
    return f'from {first:.1f} to {first + (ACROSS * DOWN - 1) * step:.1f} seconds, one picture every {step:.2f} seconds'


def sheet(film, out, moments=12):
    """One picture of the whole film."""
    seconds = facts(film)['seconds']
    down = -(-moments // ACROSS)
    ffmpeg('-i', film, '-vf', f'fps={moments / seconds:.6f}:round=up,scale=480:-2,format=yuvj420p,tile={ACROSS}x{down}:padding=6', '-frames:v', 1, out)
    return f'{out}: {moments} moments, one every {seconds / moments:.2f} seconds, left to right'

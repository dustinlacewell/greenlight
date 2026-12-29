"""Contact sheets: many moments of a film in one picture, and its sound in words."""
from array import array
from math import ceil, log10
from pathlib import Path

from greenlight.core.hearing import clock, in_words
from greenlight.core.moments import pick
from greenlight.disk import Refusal
from greenlight.video.ffmpeg import facts, ffmpeg, raw

ACROSS, DOWN = 4, 3
RATE, WIDE, HIGH = 8, 24, 10      # the small grey film in which changes are looked for
HZ, STEP = 12000, .05


def sheets_of(film, folder, sheets=None):
    """Twelve moments a sheet, in order, no name anywhere. Where much happens there are more of them. [(file, which times it holds)]"""
    seconds = facts(film)['seconds']
    if not seconds:
        raise Refusal(f'{film}: this has no length, so it is no film.')
    cells = ACROSS * DOWN
    grey = raw(film, '-an', '-vf', f'fps={RATE},scale={WIDE}:{HIGH}:flags=area,format=gray', '-f', 'rawvideo')
    size = WIDE * HIGH
    pictures = [grey[k:k + size] for k in range(0, len(grey) - size + 1, size)]
    chosen = pick(pictures, (sheets or how_many(seconds)) * cells, WIDE) if len(pictures) > 1 else [0]
    Path(folder).mkdir(parents=True, exist_ok=True)
    wanted = '+'.join(f'eq(n\\,{k})' for k in chosen)
    ffmpeg('-i', film, '-vf', f"fps={RATE},select='{wanted}',scale=480:-2,format=yuvj420p,tile={ACROSS}x{DOWN}:padding=6",
           '-fps_mode', 'vfr', f'{Path(folder).as_posix()}/%d.jpg')
    made = sorted(Path(folder).glob('*.jpg'), key=lambda p: int(p.stem))
    return [(p, 'at ' + ', '.join(clock(at / RATE) for at in chosen[k * cells:(k + 1) * cells])) for k, p in enumerate(made)]


def large_moments(film, folder):
    """Twelve moments on two sheets, large enough to see what things are made of, and one of quick steps. [(file, what it holds)]"""
    seconds, folder = facts(film)['seconds'], Path(folder)
    if not seconds:
        raise Refusal(f'{film}: this has no length, so it is no film.')
    six = 'scale=960:-2,format=yuvj420p,tile=2x3:padding=6'
    ffmpeg('-i', film, '-vf', f'fps={12 / seconds:.6f}:round=up,{six}', '-frames:v', 2, f'{folder.as_posix()}/%d.jpg')
    steps = folder / 'steps.jpg'
    ffmpeg('-ss', f'{seconds * .38:.3f}', '-i', film, '-vf', f'fps=4,{six}', '-frames:v', 1, steps)
    whole = [(p, 'six moments, left to right, then the next row') for p in sorted(folder.glob('[12].jpg'))]
    return whole + [(steps, 'six pictures, a quarter of a second apart: for what has to do with movement')]


def how_many(seconds):
    return min(10, 3 if seconds <= 20 else 3 + ceil((seconds - 20) / 12))


def sound_of(film):
    """The sound in words, one line for each stretch"""
    if not facts(film)['sound']:
        return ['No sound.']
    return in_words(*(levels(film, only) for only in ('anull', 'lowpass=300,lowpass=300', 'highpass=2000,highpass=2000')), STEP)


def levels(film, only):
    """Loudness in dB, one number every twentieth of a second"""
    data = raw(film, '-vn', '-ac', 1, '-af', only, '-ar', HZ, '-f', 's16le')
    samples = array('h', data[:len(data) // 2 * 2])
    span = int(HZ * STEP)
    return [10 * log10(sum(x * x for x in samples[k:k + span]) / span / 32768 ** 2 + 1e-9) for k in range(0, len(samples) - span + 1, span)]


def sheet(film, out, moments=12):
    """One picture of the whole film."""
    seconds = facts(film)['seconds']
    down = -(-moments // ACROSS)
    ffmpeg('-i', film, '-vf', f'fps={moments / seconds:.6f}:round=up,scale=480:-2,format=yuvj420p,tile={ACROSS}x{down}:padding=6', '-frames:v', 1, out)
    return f'{out}: {moments} moments, one every {seconds / moments:.2f} seconds, left to right'

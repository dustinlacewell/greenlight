"""Everything a machine can see in a finished film, asked at once. It names seconds to look at. The eye decides."""
import re

from greenlight.core import looking
from greenlight.video.ffmpeg import facts, ffmpeg
from greenlight.video.light import light
from greenlight.video.loudness import peak, room


def look_over(film):
    """[(ok, sentence)]"""
    seen = facts(film)
    fps = seen['fps'] or 24
    values = light(film)
    yield True, f'{seen["width"]} x {seen["height"]}, {fps:.3g} pictures a second, {seen["seconds"]:.2f} seconds'
    dark = looking.dark_seconds(values, fps)
    yield not dark, 'Black: ' + ', '.join(f'{a:.1f} to {b:.1f} s' for a, b in dark) if dark else 'There is something to see in every second.'
    still = standing(film)
    yield not still, f'Nothing moves at all from {looking.times(still)} s on' if still else 'The picture never freezes.'
    leaps = looking.leaps(values, fps)
    yield not leaps, f'The light of the whole picture jumps at {looking.times(leaps)} s. A cut? Or a fault?' if leaps else 'The light never jumps.'
    most, at = looking.flashes(values, fps)
    yield most <= looking.MOST_FLASHES, ((f'{most} flashes in the second from {at:.1f} s. More than {looking.MOST_FLASHES} can hurt people. ' if most else 'No flashes. ') +
                                         'This sees only the whole picture: small flashing parts need a real test.')
    yield room(peak(film))


def standing(film, longest=.5):
    """Seconds at which the picture freezes for longer than half a second"""
    _, said = ffmpeg('-i', film, '-an', '-vf', f'freezedetect=n=0.0005:d={longest}', '-f', 'null', '-')
    return [float(s) for s in re.findall(r'freeze_start: ([\d.]+)', said)]

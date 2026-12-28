"""Has the loudest point of a sound room? Measured on the finished file and between the samples (true peak):
making the film raises the peak, and a website that packs the sound once more raises it again."""
import re

from greenlight.video.ffmpeg import facts, ffmpeg

REFUSED, TIGHT, AIM = -.5, -1., -1.5


def peak(film):
    """True peak in dB; None when there is no sound; -inf when it is silent"""
    if not facts(film)['sound']:
        return None
    _, said = ffmpeg('-i', film, '-map', '0:a:0', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-')
    found = re.findall(r'^ *Peak: +(\S+)', said, re.M)
    return float(found[-1]) if found else None


def room(level):
    """(may it go, one sentence)"""
    if level is None:
        return True, 'There is no sound in it.'
    if level == float('-inf'):
        return True, 'There is a sound track, and nothing in it.'
    if level > REFUSED:
        down = level - AIM
        return False, f'Loudest point {level:+.1f} dB: no room. Turn the whole sound down by {down:.1f} dB and nothing else: -af volume=-{down:.1f}dB'
    if level > TIGHT:
        return True, f'Loudest point {level:+.1f} dB: it goes, but it is tight. Aim at {AIM}.'
    return True, f'Loudest point {level:+.1f} dB: room enough.'

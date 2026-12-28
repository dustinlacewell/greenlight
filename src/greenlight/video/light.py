"""The mean light of every picture of a film, 0 to 1."""
import re

from greenlight.video.ffmpeg import ffmpeg


def light(film):
    said, _ = ffmpeg('-v', 'error', '-i', film, '-an', '-vf', 'scale=160:-2:out_range=tv,format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-')
    return [max(0., (float(v) - 16) / 219) for v in re.findall(r'YAVG=([\d.]+)', said)]

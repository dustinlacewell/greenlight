"""A film cut into its scenes, with a strip of close moments for each: for studying how a film is made."""
import re
from pathlib import Path

from greenlight.video.ffmpeg import facts, ffmpeg


def cuts(film, level):
    _, said = ffmpeg('-i', film, '-an', '-vf', f"scale=320:-2,select='gt(scene,{level})',showinfo", '-f', 'null', '-')
    return [float(t) for t in re.findall(r'pts_time:([\d.]+)', said)]


def scenes(marks, seconds, shortest=.2):
    """[(from, to)] between the cuts; crumbs join the scene before them"""
    edges = [0.]
    for t in sorted(marks):
        if t - edges[-1] >= shortest and seconds - t >= shortest:
            edges.append(t)
    return list(zip(edges, [*edges[1:], seconds]))


def strips(film, folder, level=.35, moments=8):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for start, end in scenes(cuts(film, level), facts(film)['seconds']):
        out = folder / f'{start:07.2f}-{end:07.2f}.jpg'
        rate = moments / (end - start)
        ffmpeg('-ss', f'{start:.3f}', '-t', f'{end - start:.3f}', '-i', film, '-an',
               '-vf', f'fps={rate:.4f}:round=up,scale=400:-2,format=yuvj420p,tile=4x{-(-moments // 4)}:padding=4', '-frames:v', 1, '-update', 1, out)
        yield start, end, out

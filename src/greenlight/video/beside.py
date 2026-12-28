"""A new film under a loved one, so that one sees what was lost."""
from greenlight.video.ffmpeg import facts, ffmpeg

WIDTH = 320


def beside(loved, new, out, moments=6):
    """Both rows run over the whole length of their film."""
    def row(k, film):
        about = facts(film)
        return (f'[{k}:v]fps={moments / about["seconds"]:.6f}:round=up,scale={WIDTH}:-2,setsar=1,'
                f'tile={moments}x1:padding=4:nb_frames={moments}[r{k}]')
    ffmpeg('-i', loved, '-i', new, '-filter_complex',
           f'{row(0, loved)};{row(1, new)};[r0]pad=iw:ih+16:0:0:white[a];[a][r1]vstack',
           '-frames:v', 1, '-update', 1, out)
    return f'{out}: the loved one above, the new one below. Ask of each picture above: where is this below?'

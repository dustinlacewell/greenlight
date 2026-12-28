"""Numbered pictures and one sound become a film that plays everywhere in the right colours."""
from pathlib import Path

from greenlight.disk import Refusal
from greenlight.video.ffmpeg import facts, ffmpeg
from greenlight.video.loudness import peak, room

RIGHT_COLOURS = ('-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p',
                 '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv')


def join(pictures, sound, out, fps):
    """OUT is only replaced by a film that passed; a refused one lies beside it."""
    out = Path(out)
    new = out.with_name(out.stem + '.no-room' + (out.suffix or '.mp4'))
    more = ('-i', sound, '-c:a', 'aac', '-b:a', '256k', '-shortest') if sound else ()
    ffmpeg('-framerate', fps, '-i', pictures, *more[:2], *RIGHT_COLOURS, '-c:v', 'libx264', '-preset', 'slow', '-crf', 16,
           *more[2:], '-movflags', '+faststart', new)
    good, said = room(peak(new))
    if not good:
        raise Refusal(f'{out} was not made. {said}\nThe refused film: {new}')
    new.replace(out)
    seen = facts(out)
    print(f'{out}: {seen["width"]} x {seen["height"]}, {seen["seconds"]:.2f} seconds. {said}')
    if sound:
        longer = facts(sound)['seconds'] - seen['seconds']
        if abs(longer) > 1 / fps:
            print(f'The sound is {abs(longer):.2f} seconds {"longer" if longer > 0 else "shorter"} than the pictures. Does it belong to this cut?')

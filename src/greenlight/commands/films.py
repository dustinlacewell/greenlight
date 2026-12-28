"""Work on finished films with ffmpeg.

    greenlight films join out/%04d.png sound.wav film.mp4 --fps 24    pictures and sound become a film; refused when the sound has no room
    greenlight films sheet film.mp4 sheet.jpg                         the whole film in one picture
    greenlight films look-over film.mp4                               black, frozen, jumping light, flashes, loudness
    greenlight films beside loved.mp4 new.mp4 beside.jpg              what does the old one have that the new one lost?
    greenlight films strips film.mp4 FOLDER                           one strip for each scene, to study how a film is made

`join` takes `-` in place of the sound for a silent film."""
from greenlight.disk import Refusal
from greenlight.video.beside import beside
from greenlight.video.join import join
from greenlight.video.look_over import look_over
from greenlight.video.sheet import sheet
from greenlight.video.strips import strips

WITHOUT_PRODUCTION = True
FILES = {'join': 3, 'sheet': 2, 'look-over': 1, 'beside': 3, 'strips': 2}


def arguments(parser):
    parser.add_argument('does', choices=tuple(FILES))
    parser.add_argument('files', nargs='+')
    parser.add_argument('--fps', type=float, default=24)
    parser.add_argument('--moments', type=int, default=12, help='pictures on a sheet')
    parser.add_argument('--cut', type=float, default=.35, help='strips: lower finds more cuts')


def run(_, args):
    if len(args.files) != FILES[args.does]:
        raise Refusal(f'`films {args.does}` takes {FILES[args.does]} files. greenlight help films')
    return dict(join=do_join, sheet=do_sheet, beside=do_beside, strips=do_strips).get(args.does, do_look_over)(args)


def do_join(args):
    pictures, sound, out = args.files
    join(pictures, '' if sound == '-' else sound, out, args.fps)


def do_sheet(args):
    print(sheet(*args.files, args.moments))


def do_beside(args):
    print(beside(*args.files))


def do_strips(args):
    for start, end, out in strips(*args.files, args.cut):
        print(f'{start:7.2f} to {end:7.2f} s  {out}')


def do_look_over(args):
    found = list(look_over(args.files[0]))
    print(*(f'{"well" if good else "LOOK"}  {said}' for good, said in found), sep='\n')
    print('Now watch it whole, at its size. A machine does not know whether it is worth seeing.')
    return not all(good for good, _ in found)

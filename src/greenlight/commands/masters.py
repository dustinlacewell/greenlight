"""One standing version of each thing the film shows more than once, and whether a new piece kept what was loved in it.

    greenlight masters                              the list
    greenlight masters AREA                         the masters of an area or a piece, whole; `begin` hands them to each maker
    greenlight masters shows FILE boat,quay         what a picture or film shows; prints the words for one fresh looker
    greenlight masters shows FILE none "why"        nothing in it has a master
    greenlight masters seen FILE ANSWER.txt         what the looker answered ( - reads it from the pipe)
    greenlight masters without FILE boat 1 "why"    something is missing on purpose; it is said to the patron with the piece

`greenlight new master boat "the boat that lies down"` lays one down. What is lost or weak, without a reason, keeps a piece in the house."""
import tempfile
from pathlib import Path

from greenlight.commands._masters import keep, record, shut, standing, standing_in
from greenlight.commands._strangers import answer_from, hand
from greenlight.core import masters
from greenlight.core.pages import count, one_line
from greenlight.disk import Refusal
from greenlight.production import FILMS
from greenlight.video.sheet import large_moments

STEPS = dict(shows=(2, 3), seen=(1, 2), without=(4, 4))     # how many words may follow each


def arguments(parser):
    parser.add_argument('does', nargs='?', metavar='AREA | shows | seen | without')
    parser.add_argument('words', nargs='*')


def run(production, args):
    if args.does in STEPS:
        fewest, most = STEPS[args.does]
        if not fewest <= len(args.words) <= most:
            raise Refusal('How to call it: greenlight help masters')
        path, name = production.file(args.words[0])
        return dict(shows=shows, seen=seen, without=without)[args.does](production, path, name, *args.words[1:])
    found = standing_in(production, production.place(args.does)) if args.does else standing(production)
    if not found:
        print('There is no master here yet. When something is loved and comes back in the film: greenlight new master NAME "what it is"')
    elif args.does:
        print(*(m.text.strip() for m in found), sep='\n\n')
    else:
        print(*(f'{m.name:<18} {len(m.must)} things  {" ".join(m.places)}  {m.program}' for m in found), sep='\n')


def shows(production, path, name, things, why=''):
    if things == 'none':
        keep(production, path, masters.asked(name, [], sentence(why, 'Say in a sentence why nothing in it has a master.')))
        print('written down')
        return
    there = {m.name: m for m in standing(production)}
    names = [n.strip() for n in things.split(',') if n.strip()]
    if unknown := [n for n in names if n not in there]:
        raise Refusal(f'No master {", ".join(unknown)}. There are: {", ".join(there)}')
    folder = Path(tempfile.mkdtemp(prefix='look-'))
    chosen = [there[n] for n in names]
    words = hand(production, 'one looker', masters.question(pictures(path, folder), chosen, lambda m: picture_of(production, m)), folder)
    keep(production, path, masters.asked(name, names))
    print(f'{words}\nThen its answer, whole: greenlight masters seen {name} ANSWER.txt')


def pictures(path, folder):
    if path.suffix.lower() not in FILMS:
        return [path.as_posix()]
    return [f'{sheet.as_posix()}  ({what})' for sheet, what in large_moments(path, folder)]


def picture_of(production, master):
    path = production.top / master.picture
    return path.as_posix() if master.picture and path.is_file() else ''


def seen(production, path, name, source='-'):
    kept, found = already_asked(production, path, name), masters.answers(answer_from(source))
    if not found:
        raise Refusal('No line has the form "boat 1 yes | what I see".')
    kept['seen'].update(found)
    keep(production, path, kept)
    return say_how_it_stands(production, path, name)


def without(production, path, name, thing, number, why):
    if not any(m.name == thing and number in m.must for m in standing(production)):
        raise Refusal(f'There is no `{thing} {number}`: greenlight masters')
    kept = already_asked(production, path, name)
    kept['without'][f'{thing} {number}'] = sentence(why, 'Say why in a whole sentence: the patron reads it.')
    keep(production, path, kept)
    return say_how_it_stands(production, path, name)


def already_asked(production, path, name):
    kept = record(production, path)
    if not kept:
        raise Refusal(f'First: greenlight masters shows {name} THING[,THING]')
    return kept


def sentence(why, otherwise):
    if count(why) < masters.FEWEST_WORDS:
        raise Refusal(otherwise)
    return one_line(why)


def say_how_it_stands(production, path, name):
    left = shut(production, path, name)
    print('\n- '.join(['It stays in the house:', *left]) if left else 'Nothing is lost.')
    return bool(left)

"""Write down what the patron said of a file, word for word.

    greenlight verdict FILE loved|liked|mixed|refused "their words" --about motion,sound [--title "..."]
    greenlight verdict FILE liked "their words" --by "said on the phone" --picture sketch.jpg
    greenlight verdict FILE --heart       a heart, with or without words
    greenlight verdict                    verdicts nobody has answered yet

Their words whole, never your reading of them. A heart means: the right direction, compared with what they have seen so far."""
import json
from pathlib import Path

from greenlight.commands._waiting import all_verdicts
from greenlight.core import verdicts
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Format, Refusal, change_page, mark, read
from greenlight.disk import copy as copy_file


def arguments(parser):
    parser.add_argument('file', nargs='?')
    parser.add_argument('grade', nargs='?', choices=verdicts.GRADES)
    parser.add_argument('words', nargs='?', default='')
    parser.add_argument('--about', default='', help='the departments it concerns, with commas')
    parser.add_argument('--title', default='')
    parser.add_argument('--by', default='said to the director', help='where their words came in')
    parser.add_argument('--picture', action='append', default=[], metavar='FILE', help='a picture they sent with it; once for each')
    parser.add_argument('--heart', action='store_true')


def run(production, args):
    if not args.file:
        return show(production)
    path, name = production.file(args.file)
    if args.heart:
        give_heart(production, path, name)
        print('a heart, written down')
    if args.grade:
        write_down(production, name, args)
    elif not args.heart:
        raise Refusal('Which? ' + ', '.join(verdicts.GRADES))


def write_down(production, name, args):
    about = [d.strip() for d in args.about.split(',') if d.strip()]
    if unknown := set(about) - set(production.department_names()):
        raise Refusal(f'No department {", ".join(sorted(unknown))}.')
    entry = verdicts.Verdict(args.title or Path(name).name, name, one_line(args.words), production.now(),
                             one_line(args.by).replace('"', "'"), args.grade, about,
                             pictures=' '.join(f'{{picture {production.file(p)[1]}}}' for p in args.picture))
    area = area_of(production, name)
    title = top(f"the patron's verdicts on {area}, newest first", 'argued', 'recorded', 'written by greenlight as it happened', f'Verdicts: {area}')
    change_page(production.verdict_page(area), TEXT, lambda text: verdicts.put_on_top(text or title, verdicts.render(entry)))
    print(f'written down in {production.shown(production.verdict_page(area))}. Before you change anything: greenlight gate remark NAME')


def area_of(production, name):
    piece = verdicts.piece_of(name, production.settings['paths']['output'])
    return piece.split('/')[0]


def give_heart(production, path, name):
    hash_ = mark(path)
    copy = production.heart_copies / f'{hash_}{path.suffix}'
    if not copy.exists():
        copy_file(path, copy)     # never a link: a program that writes over the film would write over the loved one too

    def given(rows):
        others = [h for h in rows if h.get('hash') != hash_]
        return [*others, {'file': name, 'at': production.now(), 'hash': hash_, 'copy': production.shown(copy)}]
    change_page(production.hearts, HEARTS, given)


def hearts_in(text):
    rows = json.loads(text or '[]')
    if not isinstance(rows, list) or not all(isinstance(h, dict) for h in rows):
        raise Refusal('the list of hearts is broken, so nothing was changed')
    return rows


HEARTS = Format(hearts_in, lambda rows: json.dumps(rows, indent=1, ensure_ascii=False) + '\n')


def show(production):
    for _, v in all_verdicts(production):
        if not v.came_of_it:
            print(f'{v.at}  {v.grade}: "{v.words}"  {v.work}')

"""Lay down a folder with the pages it needs.

    greenlight new area harbour "The sea goes out and does not come back."
    greenlight new piece harbour/first-boat "A rope goes tight, and a boat lies down on its side."
    greenlight new department puppets "How does a thing without a face show what it wants?"
    greenlight new stock sound/rope-goes-tight "a rope that goes tight in half a second"
    greenlight new master boat "the boat that lies down in the mud" """
import re

from greenlight.commands._forms import AREA, DEPARTMENT, IDEA, MASTER, STOCK, TALK, WAY, WON
from greenlight.core import way
from greenlight.core.pages import one_line
from greenlight.disk import TEXT, Refusal, change_page, read, write


def arguments(parser):
    parser.add_argument('kind', choices=('area', 'piece', 'department', 'stock', 'master'))
    parser.add_argument('name', help='small letters, digits, dashes')
    parser.add_argument('sentence', help='what it is, in one plain sentence')


def run(production, args):
    parts = args.name.split('/')
    wanted = 2 if args.kind in ('piece', 'stock') else 1
    if len(parts) != wanted or not all(re.fullmatch(r'[a-z0-9][a-z0-9-]*', p) for p in parts):
        raise Refusal('A name is made of small letters, digits and dashes' + ('; here two of them: AREA/PIECE or KIND/NAME.' if wanted == 2 else '.'))
    made = dict(area=area, piece=piece, department=department, stock=stock, master=master)[args.kind](production, args.name, one_line(args.sentence))
    print(*(f'laid down: {production.shown(p)}' for p in made), sep='\n')


def lay(path, text):
    if path.exists():
        raise Refusal(f'{path} is there already.')
    write(path, text)
    return path


def area(production, name, sentence):
    made = [lay(production.way(name), WAY.format(name=name, title=name.replace('-', ' ').capitalize(), sentence=sentence)),
            lay(production.won(name), WON.format(name=name))]
    order = way.areas(read(production.the_work))
    if name not in [a for a, _ in order]:
        change_page(production.the_work, TEXT, lambda text: with_area(text, len(order), name, sentence))
        made.append(production.the_work)
    return made


def with_area(text, count, name, sentence):
    """The order of the areas stands in vision/the-work.md; a new one comes last."""
    new = AREA.format(number=count + 1, name=name, sentence=sentence)
    lines = text.rstrip('\n').split('\n')
    last = max((i for i, line in enumerate(lines) if way.areas(line)), default=None)
    if last is None:
        heading = next((i for i, line in enumerate(lines) if line.startswith('## The areas')), None)
        if heading is None:
            return '\n'.join(lines) + f'\n\n## The areas, in the order of the film\n\n{new}\n'
        after = (i for i in range(heading + 1, len(lines)) if lines[i].startswith('#'))
        end = next(after, len(lines))
        return '\n'.join(lines[:end]).rstrip('\n') + f'\n\n{new}\n' + ('\n' + '\n'.join(lines[end:]) + '\n' if lines[end:] else '')
    return '\n'.join(lines[:last + 1] + [new] + lines[last + 1:]) + '\n'


def piece(production, name, sentence):
    area_name, piece_name = name.split('/')
    if not production.way(area_name).exists():
        raise Refusal(f'There is no area `{area_name}`: greenlight new area {area_name} "what happens there"')
    made = [lay(production.idea(name), IDEA.format(name=name, title=piece_name.replace('-', ' ').capitalize(), sentence=sentence, patron=production.patron)),
            lay(production.talk(name), TALK.format(name=name))]
    row = way.Piece(piece_name, piece_name.replace('-', ' ').capitalize(), '10', 'planned', sentence.replace('|', '/'))

    def added(text):
        if any(p.piece == piece_name for p in way.pieces(text)):
            return text
        return way.with_piece(text, row) or text.rstrip('\n') + '\n\n| ' + ' | '.join(way.HEADINGS) + f' |\n|---|---|---|---|---|\n{row}\n'
    change_page(production.way(area_name), TEXT, added)
    return made + [production.way(area_name)]


def department(production, name, sentence):
    if name in production.department_names():
        raise Refusal(f'There is a department {name} already.')
    return [lay(production.departments / name / 'department.md', DEPARTMENT.format(name=name, title=name.replace('-', ' ').capitalize(), question=sentence))]


def stock(production, name, sentence):
    return [lay(production.stock / name / 'card.md', STOCK.format(what=sentence, title=name.split('/')[1].replace('-', ' ').capitalize()))]


def master(production, name, sentence):
    return [lay(production.masters / f'{name}.md', MASTER.format(what=sentence, title=name.replace('-', ' ').capitalize()))]

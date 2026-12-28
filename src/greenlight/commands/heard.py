"""Everything the patron was shown of a place and what they said: verdicts, notes, hearts. Newest first.

    greenlight heard AREA/PIECE     or AREA, or a folder below a piece
    greenlight heard film           what they said of the whole
    greenlight heard                every heart, and whether the loved file is still the one they loved"""
from greenlight.commands._said import hearts_on, notes_on, shown_on, verdicts_on
from greenlight.commands._waiting import hearts
from greenlight.disk import mark


def arguments(parser):
    parser.add_argument('place', nargs='?')


def run(production, args):
    if not args.place:
        print(*(heart(production, h) for h in reversed(hearts(production))), sep='\n')
        return 0
    where = args.place if args.place == 'film' else production.somewhere(args.place)
    parts = (('THEY SAID', verdicts_on(production, where)), ('THEY WROTE', notes_on(production, where)),
             ('HEARTS', [heart(production, h) for h in hearts_on(production, where)]), ('SHOWN, AND NO WORD YET', shown_on(production, where)))
    for title, lines in parts:
        if lines:
            print(f'\n{title}', *lines, sep='\n')
    if not any(lines for _, lines in parts):
        print(f'Nothing of {where} was shown yet, and they said nothing of it.')


def heart(production, given):
    """One heart, and where the loved thing is now"""
    file, copy = production.top / given['file'], given.get('copy')
    same = file.is_file() and mark(file) == given.get('hash')
    state = 'unchanged' if same else ('CHANGED since' if file.is_file() else 'GONE') + (f', as they saw it: {copy}' if copy else ', and no copy was kept')
    return f'- {given.get("at", "")}  {given["file"]}  {state}'

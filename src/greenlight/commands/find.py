"""Look for what the production has already, before anybody makes or decides it again.

    greenlight find WORDS
    greenlight find WORDS --in patron          only what the patron said
    greenlight find WORDS --in patron,stock    of: patron, stock, craft, lessons, knowledge, areas"""
from greenlight.core import search
from greenlight.disk import Refusal, read

PLACES = {
    'patron': 'WHAT THE PATRON SAID',
    'stock': 'WHAT CAN BE USED AGAIN',
    'craft': 'WHAT THE DEPARTMENTS KNOW',
    'lessons': 'WHAT JOBS TAUGHT',
    'knowledge': 'THE LIBRARY',
    'areas': 'THE AREAS AND THEIR TALKS',
}


def arguments(parser):
    parser.add_argument('words', nargs='+')
    parser.add_argument('--in', dest='places', default=','.join(PLACES))
    parser.add_argument('--most', type=int, default=4, help='hits of each kind')


def run(production, args):
    query, found = ' '.join(args.words), False
    for kind in args.places.split(','):
        hits = best(production, query, pages_of(production, kind.strip()), args.most)
        if hits:
            found = True
            print(f'\n{PLACES[kind.strip()]}')
            print(*hits, sep='\n')
    if not found:
        print('Nothing. It is new here.')
        return 1


def pages_of(production, kind):
    look = {
        'patron': lambda: [*production.verdict_pages(), production.notes, production.questions],
        'stock': lambda: production.stock.rglob('*.md'),
        'craft': lambda: [p for top in (production.craft, production.departments) for p in top.rglob('*.md') if production.open not in p.parents],
        'lessons': lambda: production.look_backs.glob('*.md'),
        'knowledge': lambda: production.knowledge.rglob('*.md'),
        'areas': lambda: production.areas.rglob('*.md'),
    }
    if kind not in look:
        raise Refusal(f'`{kind}` is none of ' + ', '.join(PLACES))
    return sorted(p for p in look[kind]() if p.is_file())


def best(production, query, pages, most):
    pieces = [(page, title, text) for page in pages for title, text in search.passages(read(page))]
    ranked = sorted(zip(search.scores(query, [f'{t} {x}' for _, t, x in pieces]), range(len(pieces))), reverse=True)
    out = []
    for score, k in ranked[:most]:
        if score > 0:
            page, title, text = pieces[k]
            out.append(f'- {production.shown(page)}{f" ({title})" if title else ""}: {text[:260]}{"..." if len(text) > 260 else ""}')
    return out

"""What does this production know already? One search over everything it keeps: masters, stock, the patron's words, faults, craft, the library, and what happened.

    greenlight find "a boat that lies down in the mud"       say what you make, in your own words
    greenlight find "the mud looks like plastic"             or what looks wrong
    greenlight find WORDS --more faults                      twenty finds of one kind: stands, rules, faults, craft, facts, happened

Each find is a page and the line to open it at. The pages that stand come before the library and old talk. Names that only this crew
uses, and what a picture shows when something is wrong, belong in the production's own word list: docs/formats/words.md."""
from greenlight.commands import _index, _searched
from greenlight.core import finds, passages, search, wordlist
from greenlight.disk import read

TITLES = {
    'stands': 'STANDS NOW (masters, stock)',
    'rules': '{patron} AND THE RULES',
    'faults': 'FAULTS WE KNOW',
    'craft': 'CRAFT',
    'facts': 'FACTS (the library)',
    'happened': 'WHAT HAPPENED (pieces, talks, journals)',
}


def arguments(parser):
    parser.add_argument('words', nargs='+')
    parser.add_argument('--more', choices=finds.GROUPS, help='twenty finds of one kind')


def run(production, args):
    need = ' '.join(args.words)
    things, signs = wordlist.parse(read(production.words))
    things, signs = wordlist.named(need, things), wordlist.signs_of(need, signs)
    with _index.up_to_date(production, _searched.files(production)) as index:
        pages = index.pages()
        kinds = _searched.kinds(production, pages)
        ranked = rank(production, index, need, things, signs, pages, kinds)
        missing = unheard(index, need, kinds)
    show = Shown(production, pages, need, things)
    if args.more:
        print(TITLES[args.more].format(patron=production.patron.upper()))
        print(*map(show.line, finds.best(ranked, finds.MORE, args.more)), sep='\n')
        return not finds.best(ranked, 1, args.more)
    first, groups = finds.answer(ranked)
    print(*opening(things, signs, missing), sep='\n')
    for title, found in (('READ THESE FIRST', first), *((TITLES[g].format(patron=production.patron.upper()), groups[g]) for g in finds.GROUPS)):
        if found:
            print(f'\n{title}', *map(show.line, found), sep='\n')
    if first:
        print(f'\nMore of one kind: --more {"|".join(finds.GROUPS)}')
    return not first


def rank(production, index, need, things, signs, pages, kinds):
    others = search.bare(' '.join([*(name for t in things for name in t.names), *(s.cause for s in signs)]))
    asked = finds.asked(search.bare(need), others)
    number = {name: id_ for id_, name in pages.items()}
    first = [(k, t.first) for k, t in enumerate(things)] + [(0, s.first) for s in signs]
    lifted = finds.lifts((k, [number[n] for n in named_pages(production, names) if n in number]) for k, names in first)
    return finds.rank(index.spots(), kinds, index.in_passages(asked), index.in_pages(asked), index.in_heads(asked), lifted)


def named_pages(production, names):
    return [production.shown(p) for p in map(production.page_named, names) if p]


def unheard(index, need, kinds):
    """Words of the need that stand nowhere but in the library and in old talk"""
    standing = {page for page, kind in kinds.items() if kind in finds.STANDING}
    words = [w for w in dict.fromkeys(search.split(need)) if w not in search.COMMON]
    return [w for w in words if not index.standing(search.stem(w), standing)]


def opening(things, signs, missing):
    """It never says that we have nothing: that was wrong too often, and somebody built the thing a second time."""
    for thing in things[:2]:
        ways = [('open', thing.first[:1]), ('then', thing.first[1:]), ('see also', thing.see)]
        yield f'{thing.name.upper()}: ' + '. '.join(f'{way} {", ".join(names)}' for way, names in ways if names)
    for sign in signs[:1]:
        yield f'IT MAY BE THIS: {sign.seen}\n  cause: {sign.cause}' + ''.join(f'\n  open {page}' for page in sign.first[:1])
    if missing:
        yield f'No page of ours that stands has the word: {", ".join(missing[:6])}. That does not mean that we have nothing: ask again in other words.'


class Shown:
    """A find in words: the page, the line, and the piece of it that was asked for"""
    def __init__(self, production, pages, need, things):
        self.top, self.pages, self.asked = production.top, pages, set(search.bare(' '.join([need, *(t.name for t in things)])))

    def line(self, find):
        name = self.pages[find.page]
        page = passages.page(name, read(self.top / name))
        words = next((p.text for p in page.passages if p.line == find.line), page.what).replace('*', '').replace('`', '').split()
        hits = [any(w in self.asked for w in search.bare(word)) for word in words]
        return f'  {name}:{find.line}\n    {finds.glimpse(words, hits)}'

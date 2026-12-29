"""Take a kit into this production: parts and guides that somebody handed to you, each where it is found and used.

    greenlight take-in KIT --look      say what would happen, and write nothing
    greenlight take-in KIT             do it; KIT is a folder with a kit.json

Parts go into the stock, guides into the handbooks of the departments. Nothing of a kit is run, and no file of yours is written over:
what is left alone is named at the end, and the command then leaves with code 1. Call it again with a later version of the same kit:
it brings what is new, and leaves alone what you have changed since."""
from collections import Counter
from contextlib import nullcontext

from greenlight.commands import _kit
from greenlight.commands._kit_steps import COMES, LIES_THERE, laid_down, lying_there, remember, remembered, step, target_of
from greenlight.core import kits, pages
from greenlight.disk import Refusal, alone, read


def arguments(parser):
    parser.add_argument('kit', help='the folder of the kit')
    parser.add_argument('--look', action='store_true', help='only say what would happen')


def run(production, args):
    kit = _kit.opened(args.kit)
    files = _kit.files(args.kit, kit)
    if not files:
        raise Refusal(f'{_kit.PAGE} leaves nothing to take in.')
    page = production.stock / kits.LISTS / f'{kit.name}.json'
    lying_there(page, production.stock)     # refuses a link that leads out
    with nullcontext() if args.look else alone(page):
        before = remembered(page)
        asked = [(production, place, source, before['files'].get(place)) for place, source in files.items()]
        steps = [step(*a) for a in asked]                   # all of it first: a refusal comes before the first file
        gone = [place for place in before['files'] if place not in files and target_of(production, place).exists()]
        if not args.look:
            steps = [laid_down(step(*a)) for a in asked]    # and each once more: somebody may have written meanwhile
            remember(production, page, kit, steps, before['files'], gone)
    faults = [f'{production.shown(s.target)} {fault}' for s in steps if s.source.suffix == '.md' and s.does in LIES_THERE for fault in pages.faults(read(s.source))]
    left = [s for s in steps if s.does == 'left']
    print(*telling(production, kit, steps, left, gone, faults, before, args.look), sep='\n')
    return bool(left or faults)


# ---- what is said
def telling(production, kit, steps, left, gone, faults, before, look):
    came, count = [s for s in steps if s.does in COMES], Counter(s.does for s in steps)
    yield titled(kit, before) + (f': {kit.what}' if kit.what else '')
    if came:
        yield 'This would happen. Nothing is written yet.' if look else 'It is taken in.'
    else:
        yield 'Nothing is laid down.' if left else 'Everything of it is there already.'
    yield from arrived(production, came, look)
    if count['changed']:
        yield f'  {files(count["changed"])} of these {"would replace" if look else "replaced"} an older one of this kit that you had not changed'
    if (there := count['same'] + count['kept']) and (came or left):
        yield f'  {files(there)} {"was" if there == 1 else "were"} there already'
    if left:
        yield f'\nLEFT ALONE: {files(len(left))}'
        yield from (f'  {production.shown(s.target)}: {s.why}. The kit\'s own: {s.source.as_posix()}' for s in left)
    if gone:
        yield f'\nNO LONGER IN THE KIT, and still here: {files(len(gone))}. Delete what nobody needs.'
        yield from (f'  {production.shown(target_of(production, place))}' for place in gone)
    if faults:
        yield '\nPAGES THAT OTHERS CANNOT USE YET (docs/formats/page-heads.md):'
        yield from (f'  {fault}' for fault in faults)
    yield ''
    if look:
        yield 'To do it: the same command without --look'
        return
    if any(s.place.startswith('stock/') for s in steps):
        yield f'Where a page of the kit names a file, look for it from {production.shown(production.stock)}/.'
    yield f'Next: {kit.next}' if kit.next else 'Next: greenlight find "what you want to make"'


def titled(kit, before):
    now = f'The kit {kit.name}' + (f', version {kit.version}' if kit.version else '')
    return now + (f' (you had {before["version"]})' if before['version'] and before['version'] != kit.version else '')


def arrived(production, came, look):
    """One line for the stock and one for the departments, with what lies directly in them"""
    for kind, folder in (('stock', production.stock), ('departments', production.departments)):
        inside = [s.place.split('/')[1] for s in came if s.place.startswith(kind + '/')]
        if inside:
            many = files(len(inside)) + ':' if kind == 'stock' else f'{len(inside)} page{"s" * (len(inside) != 1)} for'
            yield f'  {production.shown(folder)}/ {"would get" if look else "got"} {many} {", ".join(dict.fromkeys(inside))}'


def files(count):
    return f'{count} file{"s" * (count != 1)}'

"""Carry a page of your production into the shared craft, ready for a pull request.

    greenlight offer studio/departments/sound/handbook/a-heavy-thing-lands.md
    greenlight offer PAGE --to PATH/TO/greenlight/craft

Says no while a name of the film, a person, a path, a day or words of the patron stand in it.
A lesson that needs the film to be understood is told as an invented example."""
from pathlib import Path

from greenlight.commands._waiting import all_verdicts
from greenlight.core import jobs, notes, offer
from greenlight.core.pages import faults
from greenlight.disk import Refusal, read, write

KINDS = ('handbook', 'checks')
COMMON = {'film', 'the film', 'the patron', 'patron', 'opening', 'end', 'title', 'titles', 'trailer', 'intro', 'outro'}


def arguments(parser):
    parser.add_argument('page')
    parser.add_argument('--to', help='the folder craft/ of your checkout of Greenlight')


def run(production, args):
    path, name = production.file(args.page)
    department, kind = where(production, path)
    text = read(path)
    found = offer.leaks(text, names(production), said(production))
    problems = [f'line {n}: {what}: {words}' for n, what, words in found] + [f'the page {f}' for f in faults(text)]
    if problems:
        raise Refusal('\n'.join([f'{name} still belongs to your film. What holds only for it goes into {production.shown(production.in_this_film / department)}.md:', *problems]))
    craft = Path(args.to) if args.to else production.craft
    if not (craft / 'production/department.md').is_file() or craft.parent.name == 'greenlight' and not (craft.parent / 'pyproject.toml').is_file():
        raise Refusal('Where is your checkout of Greenlight? greenlight offer PAGE --to PATH/TO/greenlight/craft')
    target = craft / department / kind / path.name
    if target.exists() and read(target) == offer.with_origin(text):
        raise Refusal(f'The shared craft has this very page: {target}')
    was_there = target.exists()
    write(target, offer.with_origin(text))
    print(f'{"changed" if was_there else "new"}: {target}\nRead it once more as a stranger. This check knows names, not stories. Then open a pull request.')


def where(production, path):
    try:
        department, kind, _ = path.relative_to(production.departments).parts
    except ValueError:
        department = kind = ''
    if kind not in KINDS:
        raise Refusal(f'Only a page of a department can be offered: {production.shown(production.departments)}/DEPARTMENT/handbook/PAGE.md or .../checks/PAGE.md')
    return department, kind


def names(production):
    out = {production.name, production.patron, production.top.name}
    for area in production.area_names():
        out |= {area, *(p.name for p in (production.areas / area).glob('*') if p.is_dir())}
    out |= {b.job for b in jobs.begun(read(production.begun))}
    departments = set(production.department_names())
    return sorted(n for n in out if n and len(n) > 3 and n.lower() not in COMMON and n not in departments)


def said(production):
    return [v.words for _, v in all_verdicts(production)] + [n.words for n in notes.notes(read(production.notes))]

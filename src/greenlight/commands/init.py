"""Lay down a new production in a folder.

    greenlight init my-film --name "My film"

Nothing that is there already is written over."""
import json
from pathlib import Path

from greenlight.commands import new
from greenlight.disk import Refusal, read, write
from greenlight.production import DEFAULTS, PACKAGE, SETTINGS, Production, checkout

WITHOUT_PRODUCTION = True
TEMPLATE = (checkout() or PACKAGE) / 'template'
FIRST_AREA = 'opening', 'The first minute: what does somebody see before they know anything?'
RENAMED = {'gitignore': '.gitignore'}   # a file with a dot is easily lost when the package is built


def arguments(parser):
    parser.add_argument('folder')
    parser.add_argument('--name', default='', help='the name of the film')


def run(_, args):
    top = Path(args.folder).resolve()
    if (top / SETTINGS).exists():
        raise Refusal(f'There is a production in {top} already.')
    for source in sorted(p for p in TEMPLATE.rglob('*') if p.is_file() and p.suffix not in ('.py', '.pyc')):
        target = top / source.relative_to(TEMPLATE).with_name(RENAMED.get(source.name, source.name))
        if not target.exists():
            write(target, read(source))
    (top / DEFAULTS['paths']['output']).mkdir(parents=True, exist_ok=True)
    settings = json.loads(read(top / SETTINGS))
    settings['name'] = args.name or top.name
    write(top / SETTINGS, json.dumps(settings, indent=2, ensure_ascii=False) + '\n')
    if not (top / DEFAULTS['paths']['areas']).exists():
        new.area(Production(top), *FIRST_AREA)
    print(f'"{settings["name"]}" lies in {top}\n')
    print('Now, in this order:')
    print('1. Put the lines of director-agent.md into the instructions of the agent that directs (CLAUDE.md, AGENTS.md).')
    print('2. Fill in studio/vision/the-work.md together with the person who owns the vision.')
    print('3. greenlight clock   says what is missing next.')

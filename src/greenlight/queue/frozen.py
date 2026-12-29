"""What a production means by living code, the frozen copy of one job, and the watch over it while it runs."""
import json
import os
from pathlib import Path

from greenlight.core import living
from greenlight.disk import Refusal, read
from greenlight.production import SETTINGS
from greenlight.queue.freeze import Freezer

NOTES = 'reads-living-code.txt'
ON_START = Path(__file__).with_name('on_start')


def make(production, who, program, folders):
    place = production.settings['queue']['frozen']
    freezer = Freezer(production.top, production.top / place if place else production.own_cache / 'frozen', living.Living(**_words(production)))
    _no_living_code_in_pythonpath(freezer)
    freezer.clear_old()
    return freezer.freeze(who, program, folders)


def watch(production, copy):
    """What the job needs in its environment, so that it notes which living code it reads"""
    before = os.environ.get('PYTHONPATH')
    given = dict(_words(production), top=str(production.top), notes=str(copy.folder / NOTES), rules=living.__file__)
    return {'GREENLIGHT_FROZEN': json.dumps(given), 'PYTHONPATH': str(ON_START) + (os.pathsep + before if before else '')}


def read_all_the_same(copy):
    return sorted(set(read(copy.folder / NOTES).split()))


def _words(production):
    queue, paths = production.settings['queue'], production.settings['paths']
    never = [paths[name] for name in ('output', 'shared_output', 'cache', 'intake')]
    return dict(living=queue['living'], free=[*filter(None, never), *queue['may_read_living'], SETTINGS], code=queue['code'])


def _no_living_code_in_pythonpath(freezer):
    for folder in filter(None, os.environ.get('PYTHONPATH', '').split(os.pathsep)):
        try:
            way = freezer.way(folder)
        except Refusal:
            continue        # outside the production
        if freezer.living.is_living(way):
            raise Refusal(f'Not sent: PYTHONPATH names living code, {folder}. Take it out, or name it in queue.may_read_living of greenlight.json.')

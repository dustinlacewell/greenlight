"""Runs at the start of every Python program of a frozen job, and of every Python program it starts: `greenlight card send` puts this
folder into PYTHONPATH. It notes each living file of code that the job opens for reading all the same, because it put the path
together while it ran. No search through a text finds those.

The notes: `reads-living-code.txt` in the copy, one path a line. Nothing is ever stopped by it, and whatever goes wrong in here is
kept quiet: a job must not end because of its watch. (docs.python.org/3/library/site.html, usercustomize; sys.addaudithook)"""
import json
import os
import sys


def begin(given):
    from importlib.machinery import SourceFileLoader
    from importlib.util import module_from_spec, spec_from_loader
    loader = SourceFileLoader('greenlight_living', given['rules'])
    rules = module_from_spec(spec_from_loader(loader.name, loader))
    loader.exec_module(rules)
    living = rules.Living(given['living'], given['free'], given['code'])
    top, notes, seen = os.path.normcase(os.path.abspath(given['top'])) + os.sep, given['notes'], set()

    def way_of(path):
        path = os.path.normcase(os.path.abspath(os.fsdecode(path)))
        if not path.startswith(top):
            return ''
        way = path[len(top):].replace('\\', '/')
        folder, _, name = way.rpartition('/')
        if name.endswith('.pyc'):
            way = folder.replace('__pycache__', '') + name.split('.')[0] + '.py'
        return way if living.is_code(way) and living.is_living(way) else ''

    def note(event, args):
        if event != 'open' or not isinstance(args[0], (str, bytes)) or args[0] in seen or any(c in (args[1] or 'r') for c in 'wax'):
            return
        if not args[1] and args[2] & 3:      # os.open for writing
            return
        try:
            seen.add(args[0])
            if way := way_of(args[0]):
                with open(notes, 'a', encoding='utf-8') as f:
                    f.write(way + '\n')
        except Exception:
            pass
    sys.addaudithook(note)


if 'GREENLIGHT_FROZEN' in os.environ:
    try:
        begin(json.loads(os.environ['GREENLIGHT_FROZEN']))
    except Exception:
        pass

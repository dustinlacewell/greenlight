"""Runs at the start of every Python program of a frozen job, and of every one it starts: `greenlight card send` puts this folder into
PYTHONPATH (card/frozen.ts). It notes each living file of code that the job reads all the same, because it put the path together while
it ran: one path a line. Nothing is ever stopped by it, and whatever goes wrong in here is kept quiet."""
import json
import os
import sys


def begin(top, notes, living, free, code):
    top, seen = os.path.normcase(os.path.abspath(top)) + os.sep, set()

    def way_of(path):
        path = os.path.normcase(os.path.abspath(os.fsdecode(path)))
        way = path[len(top):].replace('\\', '/') if path.startswith(top) else ''
        folder, _, name = way.rpartition('/')
        if name.endswith('.pyc'):
            way = folder.replace('__pycache__', '') + name.split('.')[0] + '.py'
        low = way.lower() + '/'
        is_living = not low.startswith(tuple(free)) and (not living or low.startswith(tuple(living)))
        return way if is_living and low[:-1].endswith(tuple(code)) else ''

    def note(event, args):
        if event != 'open' or not isinstance(args[0], (str, bytes)) or args[0] in seen or (set(args[1] or '') & set('wax') if args[1] else args[2] & 3):
            return
        try:
            seen.add(args[0])
            if way := way_of(args[0]):
                with open(notes, 'a', encoding='utf-8') as f:
                    f.write(way + '\n')
        except Exception:
            pass
    sys.addaudithook(note)


try:
    if 'GREENLIGHT_FROZEN' in os.environ:
        begin(**json.loads(os.environ['GREENLIGHT_FROZEN']))
except Exception:
    pass

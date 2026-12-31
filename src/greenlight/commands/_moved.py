"""Commands that are written in TypeScript by now. The Python only hands them over, until it is gone itself."""
import os
import shutil
import subprocess
import sys

from greenlight.disk import Refusal
from greenlight.production import PACKAGE, checkout, craft_folder

SUMMARIES = {'deliver': 'Call one agent of each department into the room of a place, and say when it is paused or done.',
             'begin': "Hand a maker what a job needs: whole what it must keep to, and a list of the departments' materials for its task.",
             'hand-in': 'Give a finished piece to the director, together with what was learned and won in making it.'}
# never written in Python
NEW = ('changelog', 'elements', 'peer', 'talk')


def hand_over(words):
    """The same words, environment, folder and input; what it says and its exit code come back unchanged."""
    node = shutil.which('node')
    if not node:
        raise Refusal(f'`greenlight {words[0]}` runs with Node 24 or newer, and there is no `node` here: https://nodejs.org')
    done = subprocess.run([node, str((checkout() or PACKAGE / 'node') / 'command/main.ts'), *words], env=environment(),
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding='utf-8', errors='replace')
    sys.stdout.write(done.stdout)
    sys.stderr.write(done.stderr)
    return done.returncode


def environment():
    """Installed, the shared departments do not lie where the TypeScript looks for them."""
    return dict(os.environ) if checkout() else {**os.environ, 'GREENLIGHT_CRAFT': str(craft_folder())}

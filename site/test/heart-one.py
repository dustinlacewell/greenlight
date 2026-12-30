"""The command's half of race.test.ts: a heart for the file named on each line, as `greenlight verdict FILE --heart` gives it."""
import sys

sys.path.insert(0, sys.argv[1])
sys.dont_write_bytecode = True
from greenlight.cli import main

print('done', flush=True)
for line in sys.stdin:
    code = main(['verdict', line.strip(), '--heart'])
    print('done' if not code else f'failed {code}', flush=True)

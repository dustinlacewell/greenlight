"""Is the graphics card still there, and cool enough? NVIDIA cards only."""
import shutil
import subprocess
import time

from greenlight.disk import Refusal

HOTTEST = 84
ASK = ['nvidia-smi', '--query-gpu=temperature.gpu,power.draw,memory.used,memory.total', '--format=csv,noheader,nounits']


def look():
    try:
        done = subprocess.run(ASK, capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        return ''
    return done.stdout.strip().split('\n')[0] if done.returncode == 0 else ''


def wrong(row):
    if not row:
        return 'The graphics card does not answer.'
    heat = float(row.split(',')[0])
    return f'The graphics card is too hot: {heat:.0f} degrees.' if heat > HOTTEST else ''


def watch(once, every=20):
    if not shutil.which('nvidia-smi'):
        raise Refusal('nvidia-smi is not here, so nobody can ask the card.')
    while True:
        row = look()
        trouble = wrong(row)
        if trouble or once:
            heat, watts, used, total = row.split(', ') if row else ('?',) * 4
            print(trouble or f'All well: {heat} degrees, {watts} W, {used} of {total} MB.')
            return bool(trouble)
        time.sleep(every)

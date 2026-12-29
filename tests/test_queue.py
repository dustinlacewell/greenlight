"""One at a time, in a fair order, and a dead program holds nothing up."""
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

import studio
from greenlight.queue.line import Line, Seats
from greenlight.queue.lock import FileLock, is_held
from greenlight.queue.share import rest_after

PLAYER = '''
import sys, time
sys.path.insert(0, sys.argv[1])
from pathlib import Path
from greenlight.disk import append_line
from greenlight.queue.line import Line
folder, name, seconds = Path(sys.argv[2]), sys.argv[3], float(sys.argv[4])
with Line(folder / 'q').turn(name, 'work'):
    append_line(folder / 'story', f'{name} in\\n')
    time.sleep(seconds)
    append_line(folder / 'story', f'{name} out\\n')
'''


class Queue(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top = Path(folder.name)
        os.environ.pop('GREENLIGHT_HOLDS', None)

    def play(self, name, seconds):
        return subprocess.Popen([sys.executable, '-c', PLAYER, str(studio.TOP / 'src'), str(self.top), name, str(seconds)])

    def until(self, true, seconds=20):
        end = time.time() + seconds
        while not true():
            self.assertLess(time.time(), end, 'waited too long')
            time.sleep(.02)

    def test_never_two_at_once(self):
        running = [self.play(name, .1) for name in 'abcd']
        self.assertEqual([p.wait(60) for p in running], [0] * 4)
        story = (self.top / 'story').read_text().split('\n')[:-1]
        self.assertEqual(len(story), 8)
        for a, b in zip(story[::2], story[1::2]):
            self.assertEqual((a[2:], b[2:], a[0]), ('in', 'out', b[0]))
        self.assertEqual(len(Line(self.top / 'q').turns()), 4)

    def test_a_dead_program_frees_the_line(self):
        dead = self.play('dead', 60)
        self.until((self.top / 'story').exists)
        self.assertEqual(Line(self.top / 'q').holding()['who'], 'dead')
        dead.kill()
        dead.wait()
        self.assertEqual(self.play('next', 0).wait(20), 0)
        self.assertIsNone(Line(self.top / 'q').holding())

    def test_a_turn_inside_a_turn_does_not_wait_for_itself(self):
        line = Line(self.top / 'q')
        with line.turn('a', 'outer'):
            with line.turn('a', 'inner'):
                pass
            self.assertTrue(is_held(line.holder))
        self.assertFalse(is_held(line.holder))
        self.assertEqual([t[1] for t in line.turns()], ['outer'])

    def test_seats_are_counted(self):
        seats = Seats(self.top / 'seats', 2)
        with seats.sit() as a, seats.sit() as b:
            self.assertEqual({a, b}, {0, 1})
            third = FileLock(self.top / 'seats/seat-0')
            self.assertFalse(third.take())
            third.close()

    def test_the_screen_gets_its_share(self):
        self.assertAlmostEqual(rest_after(3., 25), 1.)
        self.assertEqual(rest_after(3., 0), 0)


class Card(studio.Studio):
    def test_the_command_runs_what_follows(self):
        out = self.top / 'out.txt'
        write = f'open({str(out)!r}, "w").write("drawn")'
        self.yes('card', 'run', 'light', 'one still', '--', sys.executable, '-c', write)
        self.assertEqual(out.read_text(), 'drawn')
        code, _ = self.call('card', 'run', 'light', 'one still', '--', sys.executable, '-c', 'raise SystemExit(7)')
        self.assertEqual(code, 7)
        self.assertIn('nobody', self.yes('card', 'status'))
        log = [json.loads(row) for row in next(self.top.rglob('queue/card/log.txt')).read_text().split('\n') if row]
        self.assertEqual([t['who'] for t in log], ['light', 'light'])


if __name__ == '__main__':
    unittest.main()

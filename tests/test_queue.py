"""One at a time, in a fair order, and nothing is ever freed while its holder still runs."""
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import studio
from greenlight.queue import line as line_module
from greenlight.queue import time_limit
from greenlight.queue.line import HOLDS, Line
from greenlight.queue.lock import FileLock, is_held
from greenlight.queue.old_lock import OldLock
from greenlight.queue.seats import SITS, Seats

PLAYER = '''
import os, sys, time
sys.path.insert(0, sys.argv[1])
from pathlib import Path
from greenlight.disk import append_line
from greenlight.queue import line, old_lock
line.LOOK_EVERY = .02
top, does, name, seconds = Path(sys.argv[2]), sys.argv[3], sys.argv[4], float(sys.argv[5])
said = sys.argv[6] if len(sys.argv) > 6 else None
its_line = line.Line(top / 'q', old_lock=old_lock.OldLock(top / 'old.lock'))

def tell(words):
    append_line(top / 'story', f'{name} {words}\\n')

def job(seconds):
    return [sys.executable, '-c', f"""
import sys, time
sys.path.insert(0, {sys.argv[1]!r})
from greenlight.disk import append_line
append_line({str(top / 'story')!r}, '{name} in\\\\n'); time.sleep({seconds}); append_line({str(top / 'story')!r}, '{name} out\\\\n')"""]

if does == 'draw':
    with its_line.turn(name, 'work', said=said, behind='behind' in name):
        tell('in'); time.sleep(seconds); tell('out')
elif does == 'crash':
    with its_line.turn(name, 'work'):
        tell('in'); tell('out'); raise ValueError('crashed')
elif does == 'start':
    with its_line.turn(name, 'work') as turn:
        sys.exit(turn.run(job(seconds)))
elif does == 'leave a child':
    with its_line.turn(name, 'work'):
        import subprocess
        subprocess.Popen([sys.executable, sys.argv[0], sys.argv[1], sys.argv[2], 'draw', name + "'s child", str(seconds)])
        while "child in" not in (top / 'story').read_text() if (top / 'story').exists() else True:
            time.sleep(.02)
elif does == 'pictures':
    with its_line.turn(name, 'work', behind='behind' in name, said=said) as turn:
        tell('in')
        end = time.time() + seconds
        while time.time() < end:
            time.sleep(.02)
            if turn.wanted(.2):
                tell('out')
                turn.step_aside(.2)
                tell('in')
        tell('out')
'''


class InAFolder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top = Path(folder.name)
        self.player = self.top / 'player.py'
        self.player.write_text(PLAYER, encoding='utf-8')
        without = {k: v for k, v in os.environ.items() if k not in (HOLDS, SITS)}
        for patch in (mock.patch.dict(os.environ, without, clear=True), mock.patch.object(line_module, 'LOOK_EVERY', .02)):
            patch.start()
            self.addCleanup(patch.stop)
        self.old = OldLock(self.top / 'old.lock')
        self.line = Line(self.top / 'q', old_lock=self.old)

    def play(self, does, name, seconds=0., *said):
        p = subprocess.Popen([sys.executable, str(self.player), str(studio.TOP / 'src'), str(self.top), does, name, str(seconds), *map(str, said)],
                             stderr=subprocess.DEVNULL)
        self.addCleanup(p.wait, 60)
        return p

    def until(self, true, seconds=30):
        end = time.time() + seconds
        while not true():
            self.assertLess(time.time(), end, 'waited too long')
            time.sleep(.01)

    def story(self):
        page = self.top / 'story'
        return page.read_text().split('\n')[:-1] if page.exists() else []

    def tells(self, words):
        return lambda: words in self.story()

    def stands_in_line(self, name):
        self.until(lambda: any(t['who'] == name for t in self.line.waiting()))

    def one_at_a_time(self):
        story = self.story()
        for a, b in zip(story[::2], story[1::2]):
            self.assertEqual((a.rsplit(' ', 1)[1], b.rsplit(' ', 1)), ('in', [a.rsplit(' ', 1)[0], 'out']), story)

    def nothing_is_left(self):
        self.assertIsNone(self.line.holding())
        self.assertIsNone(self.old.number())
        self.assertEqual((self.line.waiting(), self.line.written()), ([], {}))


class Fair(InAFolder):
    def test_never_two_at_once(self):
        running = [self.play('draw', name, .1) for name in 'abcde']
        self.assertEqual([p.wait(60) for p in running], [0] * 5)
        self.assertEqual(len(self.story()), 10)
        self.one_at_a_time()
        self.assertEqual(len(self.line.turns()), 5)
        self.nothing_is_left()

    def test_three_makers_in_the_order_they_came(self):
        with self.line.turn('me', 'work'):
            os.environ.pop(HOLDS)
            for name in ('light', 'sound', 'motion'):
                self.play('draw', name)
                self.stands_in_line(name)
        self.until(lambda: len(self.story()) == 6)
        self.assertEqual([s.split()[0] for s in self.story()[::2]], ['light', 'sound', 'motion'])

    def test_a_short_one_goes_before_long_ones_and_work_behind_goes_last(self):
        with self.line.turn('me', 'work'):
            os.environ.pop(HOLDS)
            for name, said in (('behind', 1), ('long', 300), ('short', 5)):
                self.play('draw', name, 0, said)
                self.stands_in_line(name)
        self.until(lambda: len(self.story()) == 6)
        self.assertEqual([s.split()[0] for s in self.story()[::2]], ['short', 'long', 'behind'])

    def test_a_long_job_lets_a_short_one_in_and_comes_back(self):
        self.play('pictures', 'long', 1.5)
        self.until(self.tells('long in'))
        self.play('draw', 'short', .05, 1)
        self.until(lambda: self.story()[-1:] == ['long out'] and self.story().count('long in') == 2)
        self.assertEqual(self.story(), ['long in', 'long out', 'short in', 'short out', 'long in', 'long out'])

    def test_who_gives_up_leaves_nothing_behind(self):
        with self.line.turn('me', 'work'):
            holds = os.environ.pop(HOLDS)
            with self.assertRaises(TimeoutError):
                self.line.turn('late', 'work', patience=.1).__enter__()
            self.assertEqual(self.line.waiting(), [])
            os.environ[HOLDS] = holds
        self.nothing_is_left()

    def test_who_is_not_wanted_any_more_leaves_the_line(self):
        with self.line.turn('me', 'work'):
            holds = os.environ.pop(HOLDS)
            with self.assertRaises(SystemExit):
                self.line.turn('warm', 'work', over=lambda: True).__enter__()
            self.assertEqual(self.line.waiting(), [])
            os.environ[HOLDS] = holds

    def test_a_warm_program_waits_since_its_start(self):
        with self.line.turn('me', 'work', came=time.time() - 50):
            pass
        self.assertGreaterEqual(self.line.logged()[0]['waited'], 50)


class Ends(InAFolder):
    """Whatever ends in whatever way: the line is free when, and only when, nothing of the turn runs any more"""

    def test_a_crash_frees_the_line_and_teaches_no_length(self):
        self.assertNotEqual(self.play('crash', 'a').wait(20), 0)
        self.assertEqual([t['end'] for t in self.line.logged()], ['failed'])
        self.assertEqual(self.line.turns(), [])
        self.nothing_is_left()

    def test_a_dead_program_frees_the_line_for_the_next(self):
        dead = self.play('draw', 'dead', 60)
        self.until(self.tells('dead in'))
        self.assertEqual(self.line.holding()['who'], 'dead')
        self.assertTrue(self.old.number())
        dead.kill()
        dead.wait()
        self.assertEqual(self.play('draw', 'next').wait(20), 0)
        self.assertEqual([(t['who'], t['end']) for t in self.line.logged()], [('dead', 'died'), ('next', 'done')])
        self.nothing_is_left()

    def test_a_dead_program_in_the_line_is_no_hindrance(self):
        with self.line.turn('me', 'work'):
            os.environ.pop(HOLDS)
            dead = self.play('draw', 'dead')
            self.stands_in_line('dead')
            dead.kill()
            dead.wait()
            self.assertEqual(self.line.waiting(), [])

    def test_the_job_keeps_the_line_when_its_sender_dies(self):
        sender = self.play('start', 'job', 1.)
        self.until(self.tells('job in'))
        sender.kill()
        sender.wait()
        self.assertEqual(self.line.holding()['who'], 'job')
        self.play('draw', 'next').wait(20)
        self.assertEqual(self.story(), ['job in', 'job out', 'next in', 'next out'])
        self.nothing_is_left()

    @unittest.skipUnless(os.name == 'nt', 'the tools of Windows')
    def test_who_ends_the_sender_with_all_its_children_does_not_reach_the_job(self):
        sender = self.play('start', 'job', 1.)
        self.until(self.tells('job in'))
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(sender.pid)], capture_output=True)
        self.assertEqual(self.line.holding()['who'], 'job')
        self.until(self.tells('job out'))

    def test_a_program_begun_inside_a_turn_keeps_the_line_after_it(self):
        self.play('leave a child', 'parent', 1.).wait(20)
        self.assertEqual(self.story(), ["parent's child in"])
        self.assertTrue(self.old.number())
        self.play('draw', 'next').wait(20)
        self.assertEqual(self.story(), ["parent's child in", "parent's child out", 'next in', 'next out'])
        self.nothing_is_left()

    def test_a_program_that_ends_while_we_say_that_it_still_runs_does_not_end_us(self):
        still = [[dict(who='child')]]
        with mock.patch.object(self.line, 'helpers', lambda: still.pop() if still else []):
            with self.line.turn('next', 'work'):
                self.assertEqual(self.line.holding()['who'], 'next')

    def test_a_program_whose_parent_has_left_needs_its_own_turn(self):
        with self.line.turn('parent', 'work'):
            was = os.environ[HOLDS]
        with mock.patch.dict(os.environ, {HOLDS: was}):
            with self.line.turn('child', 'work') as turn:
                self.assertIsNone(turn.inside)
                self.assertEqual(self.line.holding()['who'], 'child')

    def test_a_turn_that_is_being_taken_from_a_dead_one_has_no_inside_any_more(self):
        """Else one that begins at that very moment would draw beside the next"""
        holder = FileLock(self.line.holder)
        holder.take()
        holder.write(json.dumps(dict(who='dead', what='', ticket='1.json', since=0, came=0)))
        self.assertTrue(self.line.is_going_on('1.json'))
        with mock.patch.object(self.line, 'helpers', lambda: self.assertFalse(self.line.is_going_on('1.json'))):
            self.line.clear(holder)
        holder.close()

    def test_a_turn_inside_a_turn_does_not_wait_for_itself(self):
        with self.line.turn('a', 'outer'):
            with self.line.turn('a', 'inner'):
                pass
            self.assertTrue(is_held(self.line.holder))
        self.assertFalse(is_held(self.line.holder))
        self.assertEqual([t[1] for t in self.line.turns()], ['outer'])


class Outside(InAFolder):
    """An older lock that programs outside the line still take"""

    def test_we_wait_for_it_and_never_take_it_away(self):
        for make, remove in ((os.mkdir, os.rmdir), (lambda p: open(p, 'w').close(), os.unlink)):
            make(self.old.path)
            with self.assertRaises(TimeoutError):
                self.line.turn('me', 'work', patience=.1).__enter__()
            self.assertTrue(self.old.number())
            remove(self.old.path)
        with self.line.turn('me', 'work'):
            pass

    def test_they_wait_for_us(self):
        with self.line.turn('me', 'work'):
            with self.assertRaises(FileExistsError):
                os.mkdir(self.old.path)
        os.mkdir(self.old.path)

    def test_the_lock_of_somebody_else_stays_when_our_dead_holder_is_cleared(self):
        dead = self.play('draw', 'dead', 60)
        self.until(self.tells('dead in'))
        dead.kill()
        dead.wait()
        self.old.path.unlink()
        os.mkdir(self.old.path)
        self.line.tidy()
        self.assertTrue(self.old.path.is_dir())

    def test_after_a_restart_ours_is_cleared_and_theirs_is_not(self):
        """All programs are gone, the files lie there as they were"""
        dead = self.play('draw', 'dead', 60)
        self.until(self.tells('dead in'))
        waiting = self.play('draw', 'waiting')
        self.stands_in_line('waiting')
        for p in (waiting, dead):
            p.kill()
            p.wait()
        self.assertTrue(self.old.number())
        with self.line.turn('after', 'work', patience=5):
            self.assertEqual(self.line.holding()['who'], 'after')
        self.nothing_is_left()

        os.mkdir(self.old.path)
        self.assertFalse(self.old.is_from_before_the_start())
        with mock.patch('greenlight.queue.old_lock._started', lambda: time.time() + 9):
            self.assertTrue(self.old.is_from_before_the_start())
        with self.assertRaises(TimeoutError):
            self.line.turn('after', 'work', patience=.1).__enter__()

    def test_dying_between_the_note_and_the_lock_harms_nobody(self):
        os.mkdir(self.old.path)
        holder = FileLock(self.line.holder)
        holder.take()
        holder.write(json.dumps(dict(who='dead', what='', ticket='1.json', since=0, came=0, old_lock='12345', left=True)))
        holder.close()
        self.line.tidy()
        self.assertTrue(self.old.path.is_dir())
        self.assertEqual(self.line.logged(), [])


class Word(InAFolder):
    def test_a_broken_word_does_not_count_for_seven_turns(self):
        said = []
        now = [1000.]
        line = Line(self.top / 'q', clock=lambda: now[0])

        def turn(held, last=None):
            with line.turn('a', 'work', said=5, say=said.append) as t:
                guess = t.mine['guess']
                now[0] += held
                t.last = last and now[0] - held + last
            return guess
        self.assertEqual(turn(16, last=4), 5)       # sat on after its last launch, and nobody waited
        self.assertEqual(turn(16), 5)               # broken
        self.assertNotIn(5, [turn(1) for _ in range(7)])
        self.assertEqual(turn(1), 5)
        self.assertIn('does not count now', said[0])


class SeatsAreCounted(InAFolder):
    def seats(self, count):
        return Seats(self.top / 'seats', count, sleep=lambda s: time.sleep(.01))

    def test_the_last_one_is_kept_for_short_turns(self):
        with self.seats(2).sit():
            del os.environ[SITS]
            told = []

            def tell(words):
                told.append(words)
                raise KeyboardInterrupt
            with self.assertRaises(KeyboardInterrupt), self.seats(2).sit(tell):
                pass
            self.assertEqual(told, ['waiting for one of 2 seats'])
            with self.seats(2).sit(said=30) as seat:
                self.assertEqual(seat.path.name, 'seat-1')
            os.environ[SITS] = 'x'

    def test_who_sits_or_holds_the_card_takes_no_other(self):
        with self.seats(1).sit(), self.seats(1).sit() as second:
            self.assertIsNone(second)
        with self.line.turn('me', 'work'), self.seats(1).sit() as seat:
            self.assertIsNone(seat)


class Card(studio.Studio):
    def setUp(self):
        super().setUp()
        patch = mock.patch.object(time_limit, 'stands_round_us', lambda: False)
        patch.start()
        self.addCleanup(patch.stop)

    def test_the_command_runs_what_follows(self):
        out = self.top / 'out.txt'
        write = f'open({str(out)!r}, "w").write("drawn")'
        self.yes('card', 'run', 'light', 'one still', '--', sys.executable, '-c', write)
        self.assertEqual(out.read_text(), 'drawn')
        code, _ = self.call('card', 'run', 'light', 'one still', '--', sys.executable, '-c', 'raise SystemExit(7)')
        self.assertEqual(code, 7)
        self.assertIn('nobody', self.yes('card', 'status'))
        log = [json.loads(row) for row in next(self.top.rglob('queue/card/log.txt')).read_text().split('\n') if row]
        self.assertEqual([(t['who'], t['end']) for t in log], [('light', 'done'), ('light', 'failed')])
        self.assertRegex(self.yes('card', 'log'), r'light, one still: waited \d+ s, held \d+ s, failed')   # how many seconds is a matter of the load
        self.assertIn('no program', self.no('card', 'run', 'light', 'x', '--', 'no-such-program-here'))

    def test_no_time_limit_round_a_job(self):
        with mock.patch.object(time_limit, 'stands_round_us', lambda: True):
            self.assertIn('timeout', self.no('card', 'run', 'light', 'x', '--', sys.executable, '-c', ''))

    def test_the_settings_name_an_older_lock(self):
        self.settle(queue={'old_lock': 'cache/card.lock'})
        lock = self.top / 'cache/card.lock'
        lock.parent.mkdir(exist_ok=True)
        self.yes('card', 'run', 'light', 'x', '--', sys.executable, '-c', f'import os; assert os.path.exists({str(lock)!r})')
        lock.mkdir()
        self.assertIn('outside this line', self.yes('card', 'status'))
        self.assertTrue(lock.is_dir())


class TimeLimit(unittest.TestCase):
    def test_any_program_above_us_counts(self):
        with mock.patch.object(time_limit, '_everybody', lambda: {os.getpid(): (5, 'python'), 5: (4, 'bash'), 4: (3, 'timeout')}):
            self.assertTrue(time_limit.stands_round_us())
        with mock.patch.object(time_limit, '_everybody', lambda: {os.getpid(): (5, 'timeout'), 5: (5, 'bash')}):
            self.assertFalse(time_limit.stands_round_us())
        self.assertIn(os.getpid(), time_limit._everybody())


if __name__ == '__main__':
    unittest.main()

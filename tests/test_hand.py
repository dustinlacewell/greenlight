"""The hand: takes the card at the first launch, is off it soon after the last, never leaves the card with work still on it."""
import json
import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import studio  # noqa: F401
from greenlight.core.memory import may_have, needs_the_reserve
from greenlight.queue import line as line_module
from greenlight.queue import sender, warm
from greenlight.queue.hand import Hand
from greenlight.queue.line import HOLDS, Line
from greenlight.queue.memory import GB, Account
from greenlight.queue.tickets import drop, new_ticket


class InAFolder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top, self.settled = Path(folder.name), []
        without = {k: v for k, v in os.environ.items() if k != HOLDS}
        for patch in (mock.patch.dict(os.environ, without, clear=True), mock.patch.object(line_module, 'LOOK_EVERY', .01)):
            patch.start()
            self.addCleanup(patch.stop)
        self.line = Line(self.top / 'q')

    def hand(self, **more):
        given = dict(idle=.05, look=.01, settle=lambda: self.settled.append(self.line.holding()))
        h = Hand(lambda: self.line.turn('warm', 'a still'), **{**given, **more})
        self.addCleanup(h.close)
        return h

    def somebody_waits(self, who='other', guess=5):
        ticket = new_ticket(self.line.tickets)
        ticket.write(json.dumps(dict(who=who, what='', came=time.time(), guess=guess, behind=False)))
        self.addCleanup(ticket.close)
        return ticket


class TheHand(InAFolder):
    def test_it_takes_the_card_at_the_first_launch_and_keeps_it_while_nobody_waits(self):
        hand = self.hand()
        self.assertIsNone(self.line.holding())
        self.assertEqual(hand.mine(), 0)
        with hand:
            self.assertEqual(self.line.holding()['who'], 'warm')
        time.sleep(.15)
        self.assertEqual(self.line.holding()['who'], 'warm')
        self.assertGreater(hand.mine(), 0)

    def test_it_lets_go_when_idle_and_somebody_waits_and_only_after_the_card_is_done(self):
        hand = self.hand()
        with hand:
            other = self.somebody_waits()
            time.sleep(.15)
            self.assertEqual(self.line.holding()['who'], 'warm', 'let go in the middle of a launch')
        end = time.time() + 5
        while self.line.holding():         # looked at once: right after it let go, the line is held for a moment more to tidy it
            self.assertLess(time.time(), end, 'it did not let go')
            time.sleep(.01)
        self.assertEqual(self.settled[0]['who'], 'warm', 'the line was free before the card was')
        drop(other)

    def test_what_it_sat_on_after_the_last_launch_breaks_no_word(self):
        hand = Hand(lambda: self.line.turn('warm', 'a still', said=3), lambda: None, idle=99, look=9)
        with hand:
            pass
        hand.turn.mine['since'] -= 60
        hand.used = hand.turn.mine['since'] + 2
        hand.close()
        self.assertEqual([(t['held'] >= 60, t['broken']) for t in self.line.logged()], [(True, False)])

    def test_when_the_card_cannot_be_asked_the_line_stays_shut(self):
        def lost():
            raise RuntimeError('driver')
        hand = Hand(lambda: self.line.turn('warm', 'x'), lost, idle=99, look=9)
        with hand:
            pass
        with self.assertRaises(RuntimeError):
            hand.close()
        self.assertEqual(self.line.holding()['who'], 'warm')
        hand.settle = lambda: None
        hand.close()

    def test_the_wait_is_counted_so_that_a_clock_can_take_it_off(self):
        now = [0.]
        hand = Hand(lambda: mock.MagicMock(__enter__=lambda s: now.__setitem__(0, 7.), inside=None), lambda: None, look=9, clock=lambda: now[0])
        hand.before()
        self.assertEqual((hand.waited, hand.mine()), (7., 0.))

    def test_inside_a_turn_that_has_ended_it_takes_its_own(self):
        outer = self.line.turn('outer', 'x')
        outer.__enter__()
        hand = self.hand(look=0.)
        with hand:
            self.assertTrue(hand.turn.inside)
        was = os.environ[HOLDS]
        outer.__exit__()
        os.environ[HOLDS] = was
        with hand:
            self.assertFalse(hand.turn.inside)

    def test_it_ends_between_two_launches_when_its_sender_is_gone(self):
        with sender.at_home(self.top, {}) as environment:
            hand = self.hand(over=lambda: sender.is_gone(environment), look=0.)
            with hand:
                pass
        with self.assertRaises(SystemExit), hand:
            self.fail('it launched')
        self.assertIsNone(self.line.holding())
        self.assertFalse(sender.is_gone({}))

    def test_an_error_of_the_driver_stops_the_warm_start_for_all(self):
        self.assertEqual(warm.why_not(self.top, 'light', []), '')
        self.assertIn('ordinary', warm.why_not(self.top, 'light', ['light']))
        self.assertIn('ordinary', warm.why_not(self.top, 'light', ['all']))
        warm.stop(self.top, 'launch: 700')
        warm.stop(self.top, 'free: 709')
        self.assertIn('launch: 700', warm.why_not(self.top, 'light', []))


class Memory(InAFolder):
    def test_the_sums(self):
        no, yes = (lambda: False), (lambda: True)
        self.assertTrue(may_have(99, 0, 0, 10, 14, no), 'alone, everything goes')
        self.assertTrue(may_have(5, 5, 9, 10, 14, no), 'what one has, one keeps')
        self.assertTrue(may_have(5, 0, 5, 10, 14, no))
        self.assertFalse(may_have(6, 0, 5, 10, 14, no))
        self.assertTrue(may_have(6, 0, 5, 10, 14, yes))
        self.assertFalse(may_have(10, 0, 5, 10, 14, lambda: self.fail('a large one that waits anyway took the reserve')))
        self.assertTrue(needs_the_reserve(6, 5, 10))

    def test_two_half_loaded_programs_never_wait_for_each_other(self):
        a, b = (Account(self.top / 'm', 10, 14) for _ in 'ab')
        self.addCleanup(lambda: [f.close() for f in (b.mine, b.reserve)])
        self.assertEqual([a.ask(5 * GB), b.ask(5 * GB)], [True, True])
        self.assertTrue(a.ask(8 * GB), 'one may go on into the reserve')
        self.assertFalse(b.ask(6 * GB))
        a.mine.close()          # its program has ended
        a.reserve.close()
        self.assertTrue(b.ask(12 * GB), 'the dead take no room')

    def test_who_finds_no_room_is_off_the_card(self):
        account = mock.Mock(ask=mock.Mock(side_effect=[False, True]))
        hand = self.hand(account=account, sleep=lambda s: self.assertIsNone(self.line.holding()))
        with hand:
            pass
        hand.room(GB)
        self.assertEqual(account.ask.call_count, 2)


if __name__ == '__main__':
    unittest.main()

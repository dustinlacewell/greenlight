"""The part of the card that is the screen's"""
import unittest

import studio
from greenlight.core.resting import Presence, rest_after
from greenlight.queue.share import Share


def there(untouched=0., loud=0., heat=50):
    return Presence(lambda: untouched, lambda: loud, lambda: heat)


class Rest(unittest.TestCase):
    def test_the_sum(self):
        self.assertAlmostEqual(rest_after(3., 25), 1.)
        self.assertEqual(rest_after(3., 0), 0)
        self.assertEqual(rest_after(.1, 99), rest_after(.1, 80), 'never more than four fifths')

    def test_when_somebody_is_there(self):
        self.assertTrue(there().somebody(0))
        self.assertFalse(there(untouched=700).somebody(0))
        self.assertTrue(there(untouched=700, heat=80).somebody(0))
        self.assertTrue(there(untouched=700, loud=.1).somebody(0))

    def test_a_quiet_moment_in_a_film_and_a_hot_card(self):
        loud, heat = [.1], [81]
        p = Presence(lambda: 700, lambda: loud[0], lambda: heat[0])
        self.assertTrue(p.somebody(0))
        loud[0], heat[0] = 0, 50
        self.assertTrue(p.somebody(59))
        self.assertTrue(p.somebody(119), 'it must cool down first')
        self.assertFalse(p.somebody(121))

    def test_what_cannot_be_asked_counts_as_somebody(self):
        def cannot():
            raise OSError
        for senses in ((cannot, lambda: 0, lambda: 50), (lambda: 700, cannot, lambda: 50), (lambda: 700, lambda: 0, cannot)):
            self.assertTrue(Presence(*senses).somebody(0))


class Sharing(unittest.TestCase):
    def setUp(self):
        self.now, self.slept, self.free = 0., [], 25
        self.untouched = 0.

    def share(self):
        presence = Presence(lambda: self.untouched, lambda: 0, lambda: 50)
        return Share(lambda: self.free, presence, lambda: self.now, self.slept.append)

    def works(self, seconds):
        def settle():
            self.now += seconds
            self.settled = True
        return settle

    def test_it_rests_after_a_launch_and_hears_a_new_number(self):
        share = self.share()
        share.rest(self.works(.03))
        self.free = 50
        share.rest(self.works(.03))
        self.now += 2
        share.rest(self.works(.03))
        self.assertEqual([round(s, 4) for s in self.slept], [.01, .01, .03])

    def test_very_short_launches_are_added_up(self):
        share = self.share()
        for _ in range(5):
            share.rest(self.works(.003))
        self.assertEqual([round(s, 4) for s in self.slept], [.005])

    def test_at_full_speed_never_more_than_four_launches_ahead(self):
        self.untouched, share = 700., self.share()
        settled = []
        for _ in range(9):
            share.rest(lambda: settled.append(1))
        self.assertEqual((len(settled), self.slept), (2, []))

    def test_a_block_of_work(self):
        share = self.share()
        with share.work():
            self.now += .3
        self.assertAlmostEqual(self.slept[0], .1)


class FromTheSettings(studio.Studio):
    def test_the_number_is_read_again_while_we_render(self):
        from greenlight.queue.share import of_the_production
        ask = of_the_production()
        self.settle(queue={'share': 40})
        self.assertEqual(ask(), 40)
        self.settings_page().write_text('{"queue": {"sha')
        self.assertEqual(ask(), 40, 'half a page counts for nothing')


if __name__ == '__main__':
    unittest.main()
